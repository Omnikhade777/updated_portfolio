import type { ErrorRequestHandler, RequestHandler } from 'express';
import { MulterError } from 'multer';
import { Prisma } from '@prisma/client';
import { isProd } from '../config/env.js';
import { HttpError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: 'not_found', message: 'Not found' } });
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err instanceof MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: { code: 'upload_error', message: err.message } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'bad_json', message: 'Malformed JSON body' } });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'too_large', message: 'Request body too large' } });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: { code: 'conflict', message: 'A record with the same unique value already exists' } });
    }
    if (err.code === 'P2025') return res.status(404).json({ error: { code: 'not_found', message: 'Not found' } });
    if (err.code === 'P2003') {
      return res.status(409).json({ error: { code: 'conflict', message: 'Referenced record does not exist or is still in use' } });
    }
  }
  logger.error({ err, path: req.path }, 'unhandled error');
  res.status(500).json({
    error: { code: 'internal', message: 'Something went wrong', ...(isProd ? {} : { debug: String(err?.message ?? err) }) },
  });
};
