import { Router } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = path.join(__dirname, '..', '..', 'frontend', 'dist', '.vite', 'manifest.json');

function computeBuildHash() {
  try {
    const stat = fs.statSync(MANIFEST_PATH);
    // Content-stable hash: mtime + size encoded as base36. Changes on every build.
    return `${stat.mtimeMs.toString(36)}-${stat.size.toString(36)}`;
  } catch {
    // No built manifest (dev mode or pre-build). Use startup timestamp.
    return `dev-${Date.now().toString(36)}`;
  }
}

const BUILD_HASH = computeBuildHash();
const STARTED_AT = new Date().toISOString();

const router = Router();

router.get('/version', (_req, res) => {
  res.json({ buildHash: BUILD_HASH, startedAt: STARTED_AT });
});

export default router;
