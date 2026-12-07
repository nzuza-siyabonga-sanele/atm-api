import { pool } from '../db';
import type { RowDataPacket } from 'mysql2';

export interface CustomerRow extends RowDataPacket {
  id: number;
  account_number: string;
  name: string;
  email: string;
  pin_hash: string;
  balance_cents: string;
  failed_pin_attempts: number;
  locked: number;
}

export async function findByEmail(email: string): Promise<CustomerRow | null> {
  const [rows] = await pool.query<CustomerRow[]>(
    'SELECT * FROM customers WHERE email = ?', [email]
  );
  return rows[0] ?? null;
}

export async function findByAccount(account: string): Promise<CustomerRow | null> {
  const [rows] = await pool.query<CustomerRow[]>(
    'SELECT * FROM customers WHERE account_number = ?', [account]
  );
  return rows[0] ?? null;
}

export async function createCustomer(
  account: string, name: string, email: string, pinHash: string
): Promise<number> {
  const [r] = await pool.query(
    `INSERT INTO customers (account_number, name, email, pin_hash)
     VALUES (?, ?, ?, ?)`,
    [account, name, email, pinHash]
  );
  return (r as any).insertId;
}
export async function updateSecurity(
  id: number, failed: number, locked: boolean
): Promise<void> {
  await pool.query(
    'UPDATE customers SET failed_pin_attempts = ?, locked = ? WHERE id = ?',
    [failed, locked, id]
  );
}
export async function updateBalance(id: number, cents: number): Promise<void> {
  await pool.query(
    'UPDATE customers SET balance_cents = ? WHERE id = ?',
    [cents, id]
  );
}
