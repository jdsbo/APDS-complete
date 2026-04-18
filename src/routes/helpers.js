import path from 'path';
import { fileURLToPath } from 'url';
import { ZodError } from 'zod';
import { ValidationError } from '../errors/AppError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(__dirname, '..', '..', 'data');

// Parse request data against a Zod schema; convert ZodError into
// ValidationError (422) with a human-readable message.
export function parseOrThrow(schema, data) {
  try {
    return schema.parse(data);
  } catch (err) {
    if (err instanceof ZodError) {
      const msg = err.issues.map(i => `${i.path.join('.') || 'value'}: ${i.message}`).join('; ');
      throw new ValidationError(msg);
    }
    throw err;
  }
}
