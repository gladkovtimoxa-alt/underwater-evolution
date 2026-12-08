/**
 * Zod-схемы и middleware валидации запросов.
 */
import { z } from 'zod';
import { isValidTonAddress } from '../utils/addresses.js';

export const addressSchema = z
  .string()
  .trim()
  .refine(isValidTonAddress, 'Некорректный TON-адрес');

export const eventSchema = z.object({
  address: addressSchema,
  event: z.enum(['food', 'predator_hit', 'mutation', 'battle_win', 'battle_loss']),
  count: z.coerce.number().int().min(1).max(100).optional().default(1),
});

export const addressBodySchema = z.object({
  address: addressSchema,
});

export const mutateBodySchema = z.object({
  address: addressSchema,
});

export const acceptQuestBodySchema = z.object({
  address: addressSchema,
  questId: z.string().trim().min(1).max(100),
});

export const saveDnaBodySchema = z.object({
  address: addressSchema,
  genes: z.array(z.object({
    id: z.string(),
    name: z.string(),
    power: z.coerce.number().min(0).max(10),
    type: z.enum(['habitat', 'food', 'predator', 'apex', 'bonus']),
    mutationId: z.coerce.number().optional(),
  })).min(1).max(32),
});

export const addressParamsSchema = z.object({
  address: addressSchema,
});

/** Тело, содержащее только address (используется для /mutate, /enqueue, /leave). */
export const addressOnlyBodySchema = z.object({ address: addressSchema });

/**
 * Валидирует body по схеме; при ошибке — 400 с деталями.
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: result.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    req.validated = result.data;
    next();
  };
}

/**
 * Валидирует params. Принимает либо zod-схему, либо plain-объект
 * { field: schema } ( оборачивается в z.object ).
 */
export function validateParams(schemaOrShape) {
  const schema = typeof schemaOrShape?.safeParse === 'function'
    ? schemaOrShape
    : z.object(schemaOrShape ?? {});
  return (req, res, next) => {
    const result = schema.safeParse(req.params ?? {});
    if (!result.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: result.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    req.validatedParams = result.data;
    next();
  };
}
