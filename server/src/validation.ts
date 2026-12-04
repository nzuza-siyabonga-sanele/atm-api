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
export function validateAmountCents(body: any): number {
  if (!body || typeof body !== 'object')
    throw new ApiError('VALIDATION_ERROR', 'Body must be a JSON object');

  const { amount } = body;

  if (typeof amount !== 'number' || !Number.isFinite(amount))
    throw new ApiError('VALIDATION_ERROR', 'amount must be a number');
  if (amount <= 0)
    throw new ApiError('VALIDATION_ERROR', 'amount must be greater than 0');

  const cents = Math.round(amount * 100);
  if (Math.abs(amount * 100 - cents) > 1e-9)
    throw new ApiError('VALIDATION_ERROR', 'amount must have at most 2 decimals');

  return cents;
}
