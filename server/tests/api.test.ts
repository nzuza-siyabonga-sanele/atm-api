import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';

const uniq = Date.now();
const email = `test${uniq}@mail.com`;
const pin = '1234';
let accountNumber: string;

beforeAll(async () => {
  const res = await request(app)
    .post('/customers')
    .send({ name: 'Test User', email, pin });
  accountNumber = res.body.account_number;
});

describe('POST /customers', () => {
  it('registers a new customer with balance 0.00', async () => {
    const res = await request(app)
      .post('/customers')
      .send({ name: 'New', email: `new${uniq}@mail.com`, pin: '5678' });
    expect(res.status).toBe(201);
    expect(res.body.balance).toBe('0.00');
    expect(res.body.account_number).toMatch(/^\d{10}$/);
    expect(res.body.pin).toBeUndefined();
  });

  it('rejects duplicate email case-insensitively', async () => {
    const res = await request(app)
      .post('/customers')
      .send({ name: 'X', email: email.toUpperCase(), pin: '1111' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_EMAIL');
  });

  it('rejects bad pin', async () => {
    const res = await request(app)
      .post('/customers')
      .send({ name: 'X', email: `x${uniq}@mail.com`, pin: '12' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /balance', () => {
  it('returns balance with correct pin', async () => {
    const res = await request(app)
      .get(`/accounts/${accountNumber}/balance`)
      .set('X-PIN', pin);
    expect(res.status).toBe(200);
    expect(res.body.balance).toBe('0.00');
  });

  it('rejects wrong pin', async () => {
    const res = await request(app)
      .get(`/accounts/${accountNumber}/balance`)
      .set('X-PIN', '0000');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_PIN');
  });

  it('rejects missing pin', async () => {
    const res = await request(app)
      .get(`/accounts/${accountNumber}/balance`);
    expect(res.status).toBe(401);
  });

  it('returns 404 for unknown account', async () => {
    const res = await request(app)
      .get('/accounts/0000000000/balance')
      .set('X-PIN', pin);
    expect(res.status).toBe(404);
  });
});

describe('Lockout', () => {
  it('locks after 3 wrong PINs, rejects even correct PIN', async () => {
    const reg = await request(app)
      .post('/customers')
      .send({ name: 'Lock', email: `lock${uniq}@mail.com`, pin: '9999' });
    const acct = reg.body.account_number;

    await request(app).get(`/accounts/${acct}/balance`).set('X-PIN', '0000').expect(401);
    await request(app).get(`/accounts/${acct}/balance`).set('X-PIN', '0000').expect(401);
    await request(app).get(`/accounts/${acct}/balance`).set('X-PIN', '0000').expect(423);
    const res = await request(app).get(`/accounts/${acct}/balance`).set('X-PIN', '9999');
    expect(res.status).toBe(423);
    expect(res.body.error.code).toBe('ACCOUNT_LOCKED');
  });
});

describe('Deposit / Withdraw', () => {
  it('preserves decimal precision: 0.1 + 0.2 = 0.30', async () => {
    const reg = await request(app)
      .post('/customers')
      .send({ name: 'P', email: `p${uniq}@mail.com`, pin: '1234' });
    const acct = reg.body.account_number;

    await request(app).post(`/accounts/${acct}/deposit`).set('X-PIN', '1234').send({ amount: 0.1 });
    const res = await request(app).post(`/accounts/${acct}/deposit`).set('X-PIN', '1234').send({ amount: 0.2 });
    expect(res.body.balance).toBe('0.30');
  });

  it('rejects non-multiple-of-R10 withdrawal, balance unchanged', async () => {
    const reg = await request(app)
      .post('/customers')
      .send({ name: 'W', email: `w${uniq}@mail.com`, pin: '1234' });
    const acct = reg.body.account_number;

    await request(app).post(`/accounts/${acct}/deposit`).set('X-PIN', '1234').send({ amount: 100 });
    const res = await request(app).post(`/accounts/${acct}/withdraw`).set('X-PIN', '1234').send({ amount: 25 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');

    const bal = await request(app).get(`/accounts/${acct}/balance`).set('X-PIN', '1234');
    expect(bal.body.balance).toBe('100.00');
  });

  it('rejects over-balance withdrawal, balance unchanged', async () => {
    const reg = await request(app)
      .post('/customers')
      .send({ name: 'I', email: `i${uniq}@mail.com`, pin: '1234' });
    const acct = reg.body.account_number;

    await request(app).post(`/accounts/${acct}/deposit`).set('X-PIN', '1234').send({ amount: 50 });
    const res = await request(app).post(`/accounts/${acct}/withdraw`).set('X-PIN', '1234').send({ amount: 100 });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INSUFFICIENT_FUNDS');

    const bal = await request(app).get(`/accounts/${acct}/balance`).set('X-PIN', '1234');
    expect(bal.body.balance).toBe('50.00');
  });

  it('rejects invalid amounts', async () => {
    const reg = await request(app)
      .post('/customers')
      .send({ name: 'V', email: `v${uniq}@mail.com`, pin: '1234' });
    const acct = reg.body.account_number;

    await request(app).post(`/accounts/${acct}/deposit`).set('X-PIN', '1234').send({ amount: -5 }).expect(400);
    await request(app).post(`/accounts/${acct}/deposit`).set('X-PIN', '1234').send({ amount: 0.123 }).expect(400);
  });
});
