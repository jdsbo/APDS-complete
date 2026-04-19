#!/usr/bin/env node
// ─── LM Lexicon Build Script (one-shot; commit the output, not the script's runs) ───
// Usage: node scripts/build-lm-lexicon.mjs <path-or-url-to-Loughran-McDonald_MasterDictionary.csv>
//
// Downloads the SRAF Loughran-McDonald master dictionary CSV, extracts the six
// category columns, lowercases + dedupes, writes src/data/loughran-mcdonald-lexicon.json.
//
// Run once per SRAF update. Output is committed to the repo so tests run offline.
// Per 09-CONTEXT.md: six categories only (positive/negative/uncertainty/litigious/
// modalStrong/modalWeak). `constraining` is intentionally dropped.

import { writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.join(__dirname, '..', 'src', 'data', 'loughran-mcdonald-lexicon.json');

// SRAF hosts the master dictionary behind a landing page; the canonical CSV URL
// changes per annual release. Operators must download the CSV manually and pass
// the local path via CLI arg, OR set LM_CSV_URL if a direct URL is known-good.
const CSV_SOURCE = process.argv[2] ?? process.env.LM_CSV_URL;
if (!CSV_SOURCE) {
  console.error('Usage: node scripts/build-lm-lexicon.mjs <path-to-Loughran-McDonald_MasterDictionary.csv>');
  console.error('Source: https://sraf.nd.edu/loughranmcdonald-master-dictionary/');
  process.exit(1);
}

async function readCsv(source) {
  if (source.startsWith('http')) {
    const res = await fetch(source);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${source}`);
    return await res.text();
  }
  const { readFileSync } = await import('fs');
  return readFileSync(source, 'utf-8');
}

// Minimal CSV parser: SRAF master dictionary uses comma-separated rows with no
// embedded commas or quotes in the Word/category columns (only numeric flags).
function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  const header = lines[0].split(',').map(h => h.trim());
  const rows = lines.slice(1).map(line => {
    const cells = line.split(',');
    const row = {};
    for (let i = 0; i < header.length; i++) row[header[i]] = cells[i];
    return row;
  });
  return { header, rows };
}

const csv = await readCsv(CSV_SOURCE);
const { rows } = parseCsv(csv);

const CATEGORIES = {
  positive: 'Positive',
  negative: 'Negative',
  uncertainty: 'Uncertainty',
  litigious: 'Litigious',
  modalStrong: 'Strong_Modal',
  modalWeak: 'Weak_Modal',
};

const buckets = Object.fromEntries(Object.keys(CATEGORIES).map(k => [k, new Set()]));

for (const row of rows) {
  const word = (row.Word ?? '').toLowerCase().trim();
  if (!word || /\s/.test(word)) continue; // W-7 invariant: single-token only
  for (const [jsKey, csvCol] of Object.entries(CATEGORIES)) {
    const flag = Number(row[csvCol]);
    if (Number.isFinite(flag) && flag > 0) buckets[jsKey].add(word);
  }
}

const lexicon = {
  version: '1993-2025',
  ...Object.fromEntries(
    Object.entries(buckets).map(([k, set]) => [k, Array.from(set).sort()])
  ),
};

writeFileSync(OUT_PATH, JSON.stringify(lexicon, null, 2) + '\n', 'utf-8');
const sizeKB = (JSON.stringify(lexicon).length / 1024).toFixed(1);
console.log(`Wrote ${OUT_PATH} (${sizeKB} KB)`);
for (const [k, v] of Object.entries(lexicon)) {
  if (Array.isArray(v)) console.log(`  ${k}: ${v.length}`);
}
