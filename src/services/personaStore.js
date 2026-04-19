// ─── Persona Store ────────────────────────────────────────────────────────────
// CRUD for custom user-defined personas. Preset personas live in constants.js and
// are NEVER seeded into this store (see Pitfall 4 in research/PITFALLS.md).
//
// NOTE: No file-level lock. Concurrent writes may lose records.
// Acceptable for single-user local dashboard. Replace with a DB for multi-user.

import { readFile, writeFile } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'node:crypto';
import { PERSONAS } from '../config/constants.js';
import { NotFoundError, ValidationError } from '../errors/AppError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.APDS_DATA_DIR
  ?? path.join(__dirname, '..', '..', 'data');
const PERSONAS_FILE = path.join(DATA_DIR, 'personas.json');

const PRESET_IDS = Object.keys(PERSONAS); // ['retail', 'blackrock', 'jpm']

// ─── DeployConfig Templates ──────────────────────────────────────────────────
// Auto-derived from riskTolerance at creation. Users never submit deployConfig directly.
// Values locked in 05-CONTEXT.md decision D-02.

export const DEPLOY_TEMPLATES = {
  conservative: {
    immediateDefensivePct: 30, initialEquityPct: 25, broadeningPct: 25, reservePct: 20,
    bondTarget: 33, goldTarget: 10, equityTarget: 40, cashTarget: 12, intlTarget: 5,
  },
  moderate: {
    immediateDefensivePct: 25, initialEquityPct: 25, broadeningPct: 30, reservePct: 20,
    bondTarget: 20, goldTarget: 10, equityTarget: 50, cashTarget: 10, intlTarget: 10,
  },
  aggressive: {
    immediateDefensivePct: 15, initialEquityPct: 35, broadeningPct: 35, reservePct: 15,
    bondTarget: 10, goldTarget: 5, equityTarget: 65, cashTarget: 10, intlTarget: 10,
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function loadJson(filePath, fallback) {
  try {
    const raw = await readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function saveJson(filePath, data) {
  await writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function formatCapitalLabel(capital) {
  if (capital >= 1e9) return `$${(capital / 1e9).toFixed(1).replace(/\.0$/, '')}B`;
  if (capital >= 1e6) return `$${(capital / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  return `$${capital.toLocaleString('en-US')}`;
}

function cloneDeployConfig(riskTolerance) {
  const template = DEPLOY_TEMPLATES[riskTolerance];
  if (!template) {
    throw new ValidationError(`Unknown riskTolerance '${riskTolerance}' — no deployConfig template`);
  }
  return { ...template };
}

function assertNotPresetId(id) {
  if (PRESET_IDS.includes(id)) {
    throw new ValidationError(`Persona ID '${id}' is a preset and cannot be modified through the custom store`);
  }
}

function assertUniqueName(all, name, excludeId = null) {
  const needle = name.trim().toLowerCase();
  const conflict = all.find(p => p.id !== excludeId && p.name.trim().toLowerCase() === needle);
  if (conflict) {
    throw new ValidationError(`Persona name '${name}' already exists`);
  }
}

// PHLD-01 (Phase 9): Service-level weight-sum validation. Schema layer accepts
// optional holdings; this check rejects sums outside 1.0 ± 0.01 tolerance.
// Empty arrays fail too (sum = 0). Absent field (undefined/null) is allowed —
// the absent-field case means "use fallback chain" in forecast/report.
function assertValidHoldingsSum(holdings) {
  if (holdings === undefined || holdings === null) return; // absent = use fallback chain
  if (!Array.isArray(holdings)) {
    throw new ValidationError('holdings must be an array');
  }
  const sum = holdings.reduce((acc, h) => acc + (Number(h?.weight) || 0), 0);
  if (Math.abs(sum - 1.0) > 0.01) {
    throw new ValidationError(
      `Holdings weights must sum to 1.0 ± 0.01 (got ${sum.toFixed(4)})`
    );
  }
}

// ─── CRUD ────────────────────────────────────────────────────────────────────

export async function getPersonas() {
  return loadJson(PERSONAS_FILE, []);
}

export async function getPersona(id) {
  const all = await getPersonas();
  return all.find(p => p.id === id) ?? null;
}

export async function createPersona({ name, capital, riskTolerance, investorType, description, holdings }) {
  const all = await getPersonas();
  assertUniqueName(all, name);
  // PHLD-01: weight-sum validation at service layer (shape validated by Zod schema).
  assertValidHoldingsSum(holdings);

  const id = `cp_${randomUUID()}`;
  // Defense-in-depth: randomUUID-derived IDs cannot collide with preset keys,
  // but if ID generation is ever changed this guard prevents Pitfall 1.
  assertNotPresetId(id);

  const now = new Date().toISOString();
  const persona = {
    id,
    name: name.trim(),
    capital,
    capitalLabel: formatCapitalLabel(capital),
    investorType,
    riskTolerance,
    description: description ?? '',
    deployConfig: cloneDeployConfig(riskTolerance),
    // PHLD-01: include holdings only when explicitly provided. Absent = use fallback chain.
    ...(holdings !== undefined ? { holdings } : {}),
    createdAt: now,
    updatedAt: now,
  };

  const updated = [...all, persona];
  await saveJson(PERSONAS_FILE, updated);
  return persona;
}

export async function updatePersona(id, patch) {
  assertNotPresetId(id); // preset-immutability defense-in-depth (presets never in store anyway)
  const all = await getPersonas();
  const idx = all.findIndex(p => p.id === id);
  if (idx === -1) throw new NotFoundError(`Persona ${id} not found`);

  if (patch.name !== undefined) {
    assertUniqueName(all, patch.name, id);
  }

  // PHLD-01: weight-sum validation when holdings patched to a non-null value.
  // null means "clear field back to fallback chain" — skip the sum check.
  if (patch.holdings !== undefined && patch.holdings !== null) {
    assertValidHoldingsSum(patch.holdings);
  }

  const existing = all[idx];
  const newRiskTolerance = patch.riskTolerance ?? existing.riskTolerance;
  const newCapital = patch.capital ?? existing.capital;

  // PHLD-01: Build merged persona WITHOUT the existing holdings key by default,
  // then conditionally re-add it. This lets `patch.holdings === null` cleanly
  // remove the field from the persisted record (JSON.stringify drops undefined
  // keys, so we never include a holdings key in the null-clear path).
  const { holdings: existingHoldings, ...existingWithoutHoldings } = existing;
  const shouldClearHoldings = patch.holdings === null;
  const nextHoldings = patch.holdings !== undefined
    ? (shouldClearHoldings ? undefined : patch.holdings)
    : existingHoldings;

  const updatedPersona = {
    ...existingWithoutHoldings,
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.capital !== undefined ? { capital: patch.capital, capitalLabel: formatCapitalLabel(newCapital) } : {}),
    ...(patch.investorType !== undefined ? { investorType: patch.investorType } : {}),
    ...(patch.riskTolerance !== undefined
      ? { riskTolerance: newRiskTolerance, deployConfig: cloneDeployConfig(newRiskTolerance) }
      : {}),
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(nextHoldings !== undefined ? { holdings: nextHoldings } : {}),
    updatedAt: new Date().toISOString(),
  };

  const updatedList = [
    ...all.slice(0, idx),
    updatedPersona,
    ...all.slice(idx + 1),
  ];

  await saveJson(PERSONAS_FILE, updatedList);
  // Return the constructed object directly — NOT updatedList[idx] — to avoid the
  // stale-return pattern documented in research/PITFALLS.md Pitfall 8.
  return updatedPersona;
}

export async function deletePersona(id) {
  assertNotPresetId(id);
  const all = await getPersonas();
  const filtered = all.filter(p => p.id !== id);
  if (filtered.length === all.length) throw new NotFoundError(`Persona ${id} not found`);
  await saveJson(PERSONAS_FILE, filtered);
}
