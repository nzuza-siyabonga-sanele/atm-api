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
