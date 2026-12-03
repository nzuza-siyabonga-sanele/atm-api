import { ApiError } from './errors';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegister(body: any) {
  if (!body || typeof body !== 'object')
    throw new ApiError('VALIDATION_ERROR', 'Body must be a JSON object');

  const { name, email, pin } = body;

  if (typeof name !== 'string' || name.trim() === '')
    throw new ApiError('VALIDATION_ERROR', 'name is required');
  if (typeof email !== 'string' || !EMAIL_RE.test(email))
    throw new ApiError('VALIDATION_ERROR', 'email is invalid');
  if (typeof pin !== 'string' || !/^\d{4}$/.test(pin))
    throw new ApiError('VALIDATION_ERROR', 'pin must be exactly 4 digits');

  return { name: name.trim(), email: email.toLowerCase(), pin };
}
