import { Router } from 'express';
import { buildReport } from '../services/reportBuilder.js';
import { resolvePersona } from '../services/personaResolver.js';

const router = Router();

router.get('/defense-report', async (req, res, next) => {
  try {
    const personaId = req.query.persona || 'retail';
    const persona = await resolvePersona(personaId);
    const report = await buildReport(personaId, persona);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

export default router;
