import { Router } from 'express';
import {
  getPersonas, createPersona,
  updatePersona, deletePersona,
} from '../services/personaStore.js';
import { resolvePersona } from '../services/personaResolver.js';
import { ForbiddenError } from '../errors/AppError.js';
import { personaCreateSchema, personaUpdateSchema } from '../schemas/personaSchema.js';
import { PERSONAS } from '../config/constants.js';
import { parseOrThrow } from './helpers.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const presets = Object.values(PERSONAS).map(p => ({ ...p, isPreset: true }));
    const custom = (await getPersonas()).map(p => ({ ...p, isPreset: false }));
    res.json([...presets, ...custom]);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const persona = await resolvePersona(req.params.id);
    res.json(persona);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const input = parseOrThrow(personaCreateSchema, req.body);
    const persona = await createPersona(input);
    res.status(201).json(persona);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (Object.keys(PERSONAS).includes(req.params.id)) {
      throw new ForbiddenError('Preset personas cannot be modified');
    }
    const patch = parseOrThrow(personaUpdateSchema, req.body);
    const updated = await updatePersona(req.params.id, patch);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (Object.keys(PERSONAS).includes(req.params.id)) {
      throw new ForbiddenError('Preset personas cannot be deleted');
    }
    await deletePersona(req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
