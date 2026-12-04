import { ApiError } from '../errors';

export function errorHandler(err: any, _req: any, res: any, _next: any) {
  if (err instanceof ApiError)
    return res.status(err.status).json({
      error: { code: err.code, message: err.message },
    });

  if (err?.type === 'entity.parse.failed')
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Malformed JSON' },
    });

  console.error(err);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Server error' },
  });
}
