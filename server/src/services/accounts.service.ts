import bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import { ApiError } from '../errors';
import * as repo from '../repositories/customers.repo';

async function generateAccountNumber(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const n = String(randomInt(1_000_000_000, 9_999_999_999));
    if (!(await repo.findByAccount(n))) return n;
  }
  throw new Error('Could not allocate account number');
}

export async function register(name: string, email: string, pin: string) {
  if (await repo.findByEmail(email))
    throw new ApiError('DUPLICATE_EMAIL', 'Email already registered');

  const account = await generateAccountNumber();
  const hash = await bcrypt.hash(pin, 10);
  await repo.createCustomer(account, name, email, hash);

  return {
    account_number: account,
    name,
    email,
    balance: '0.00',
  };
}
function fmt(cents: number): string {
	return (cents / 100).toFixed(2);
}
async function authorize(
	account: string, pin: string | undefined
): Promise<repo.CustomerRow> {
	const c = await repo.findByAccount(account);
	if (!c) throw new ApiError('ACCOUNT_NOT_FOUND', 'Account not found');
// locked check BEFORE pin check — brief requires this order
  if (c.locked) throw new ApiError('ACCOUNT_LOCKED', 'Account is locked');

  const ok = typeof pin === 'string' && (await bcrypt.compare(pin, c.pin_hash));
  if (!ok) {
    const next = c.failed_pin_attempts + 1;
    if (next >= 3) {
      await repo.updateSecurity(c.id, next, true);
      throw new ApiError('ACCOUNT_LOCKED', 'Account locked after 3 wrong PINs');
    }
    await repo.updateSecurity(c.id, next, false);
    throw new ApiError('INVALID_PIN', 'Invalid PIN');
  }

  if (c.failed_pin_attempts !== 0)
    await repo.updateSecurity(c.id, 0, false);

  return c;
}
export async function getBalance(account: string, pin?: string) {
  const c = await authorize(account, pin);
  return {
    account_number: c.account_number,
    balance: fmt(Number(c.balance_cents)),
  };
}
export async function deposit(
  account: string, pin: string | undefined, cents: number
) {
  const c = await authorize(account, pin);
  const newBalance = Number(c.balance_cents) + cents;
  await repo.updateBalance(c.id, newBalance);
  return { account_number: c.account_number, balance: fmt(newBalance) };
}

export async function withdraw(
  account: string, pin: string | undefined, cents: number
) {
  const c = await authorize(account, pin);

  // brief: withdrawal must be a multiple of R10
  if (cents % 1000 !== 0)
    throw new ApiError('VALIDATION_ERROR', 'Withdrawal must be a multiple of R10');

  // brief: can't exceed balance
  if (cents > Number(c.balance_cents))
    throw new ApiError('INSUFFICIENT_FUNDS', 'Insufficient funds');

  const newBalance = Number(c.balance_cents) - cents;
  await repo.updateBalance(c.id, newBalance);
  return { account_number: c.account_number, balance: fmt(newBalance) };
}
