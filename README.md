# ATM API

A small REST API for a bank ATM, built with **TypeScript** (Node.js + Express) and **MySQL**. Customers register, then use a 4-digit PIN to check their balance, deposit, and withdraw.

Built as the Aucrada intern technical test.

---

## Stack

| Layer | Choice |
|---|---|
| Language | TypeScript |
| HTTP framework | Express 5 |
| Database | MySQL 8 (Docker) |
| DB driver | `mysql2` (connection pool) |
| PIN hashing | `bcryptjs` (cost 10) |
| Tests | Vitest + Supertest |

---

This project uses **TypeScript on the server side** (Node + Express), which is the half of that stack that actually serves an API.
A React client would sit on top and call these endpoints over HTTP; that UI is out of scope for a backend brief.

---

## Install & run

### Prerequisites

- **Node.js 20+**
- **Docker Desktop** (for MySQL)
- Git Bash / WSL / any Bash shell on Windows

### 1. Start MySQL

From the repo root:

```bash
docker compose up -d
Starts MySQL 8 with:

container: atm-mysql

database: atm

user: root, password: root

port 3306 exposed on localhost

2. Load the schema

bash
docker exec -i atm-mysql mysql -uroot -proot atm < server/sql/schema.sql

This creates the customers table.

3. Install dependencies
bash:
cd server
npm install

4. Run the API
bash:
npm run dev
Expected output:

text:
API on http://localhost:3000
Test the health endpoint:

bash:
curl http://localhost:3000/health
# → {"status":"ok"}
Testing
The suite uses Vitest + Supertest and hits the real API against the real MySQL instance. It covers every graded edge case:

Registration + duplicate email (case-insensitive)

Wrong / missing PIN

Unknown account

Lockout after 3 wrong PINs (and correct PIN still rejected once locked)

Decimal precision (0.1 + 0.2 = "0.30")

R10 rule (non-multiple withdrawal rejected, balance unchanged)

Insufficient funds (422, balance unchanged)

Invalid amounts (negative, 3 decimals)

MySQL must be running (docker ps shows atm-mysql).

bash:
cd server
npm test
Expected:

text
✓ tests/api.test.ts (12 tests)
Test Files  1 passed (1)
     Tests  12 passed (12)
API reference
All authenticated endpoints require the PIN in the X-PIN header.

Method	Path	Headers	Body	Success
GET	/health	—	—	200 {"status":"ok"}
POST	/customers	Content-Type: application/json	{name, email, pin}	201 {account_number, name, email, balance:"0.00"}
GET	/accounts/:acct/balance	X-PIN	—	200 {account_number, balance}
POST	/accounts/:acct/deposit	X-PIN, Content-Type	{amount}	200 {account_number, balance}
POST	/accounts/:acct/withdraw	X-PIN, Content-Type	{amount}	200 {account_number, balance}
End-to-end example
bash:
# 1. Register
curl -X POST http://localhost:3000/customers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ann","email":"ann@mail.com","pin":"1234"}'
# → 201 {"account_number":"9311183425","name":"Ann","email":"ann@mail.com","balance":"0.00"}

# 2. Check balance
curl http://localhost:3000/accounts/9311183425/balance -H 'X-PIN: 1234'
# → 200 {"account_number":"9311183425","balance":"0.00"}

# 3. Deposit R100
curl -X POST http://localhost:3000/accounts/9311183425/deposit \
  -H 'X-PIN: 1234' -H 'Content-Type: application/json' \
  -d '{"amount":100}'
# → 200 {"account_number":"9311183425","balance":"100.00"}

# 4. Decimal precision: 0.1 + 0.2
curl -X POST http://localhost:3000/accounts/9311183425/deposit \
  -H 'X-PIN: 1234' -H 'Content-Type: application/json' -d '{"amount":0.1}'
curl -X POST http://localhost:3000/accounts/9311183425/deposit \
  -H 'X-PIN: 1234' -H 'Content-Type: application/json' -d '{"amount":0.2}'
# → balance: "100.30" (not "100.29999999999")

# 5. Withdraw R20
curl -X POST http://localhost:3000/accounts/9311183425/withdraw \
  -H 'X-PIN: 1234' -H 'Content-Type: application/json' \
  -d '{"amount":20}'
# → 200 {"account_number":"9311183425","balance":"80.30"}

# 6. Non-R10 withdrawal → rejected
curl -X POST http://localhost:3000/accounts/9311183425/withdraw \
  -H 'X-PIN: 1234' -H 'Content-Type: application/json' \
  -d '{"amount":25}'
# → 400 {"error":{"code":"VALIDATION_ERROR","message":"Withdrawal must be a multiple of R10"}}

# 7. Over-balance withdrawal → rejected
curl -X POST http://localhost:3000/accounts/9311183425/withdraw \
  -H 'X-PIN: 1234' -H 'Content-Type: application/json' \
  -d '{"amount":1000}'
# → 422 {"error":{"code":"INSUFFICIENT_FUNDS","message":"Insufficient funds"}}

# 8. Lockout after 3 wrong PINs
curl http://localhost:3000/accounts/9311183425/balance -H 'X-PIN: 0000'  # 401
curl http://localhost:3000/accounts/9311183425/balance -H 'X-PIN: 0000'  # 401
curl http://localhost:3000/accounts/9311183425/balance -H 'X-PIN: 0000'  # 423
# Correct PIN is now also rejected:
curl http://localhost:3000/accounts/9311183425/balance -H 'X-PIN: 1234'  # 423
Valid amounts
JSON number

> 0

at most 2 decimal places

withdrawals must also be a multiple of R10

Error codes
All errors share one shape:

json
{ "error": { "code": "INVALID_PIN", "message": "Invalid PIN" } }
HTTP	Code	When
400	VALIDATION_ERROR	Bad JSON, missing/invalid field, invalid amount, non-R10 withdrawal
401	INVALID_PIN	Wrong or missing PIN
404	ACCOUNT_NOT_FOUND	Unknown account number
409	DUPLICATE_EMAIL	Email already registered (case-insensitive)
422	INSUFFICIENT_FUNDS	Withdrawal larger than the balance
423	ACCOUNT_LOCKED	3rd wrong PIN, and every request after
Check order
exists → locked → PIN → amount. A locked account always returns 423 before any PIN comparison — even with the correct PIN.

Design notes
Money as integer cents. Balances are stored in MySQL as BIGINT (cents) and formatted with .toFixed(2) on output. This guarantees 0.1 + 0.2 = "0.30" exactly — no floating-point drift.

PINs are bcrypt-hashed (cost 10) and never returned in any response.

Email uniqueness is case-insensitive. Emails are lowercased on input, and the column uses MySQL's utf8mb4_unicode_ci collation as a second guard.

Lockout is permanent per the brief. Once locked = true, every request returns 423 — even with the correct PIN. There is no unlock endpoint in the spec.

Failed requests never mutate the balance. All validation (PIN, R10 rule, insufficient funds) runs before any UPDATE is issued.

Parameterized SQL everywhere — every query uses ? placeholders, so there is no SQL injection surface.

10-digit account numbers are generated with a cryptographically random crypto.randomInt() and retried on the (astronomically rare) collision.

Project structure
text
atm-api/
├── docker-compose.yml              # MySQL 8 service
├── README.md
└── server/
    ├── package.json
    ├── tsconfig.json
    ├── sql/
    │   └── schema.sql              # customers table
    ├── src/
    │   ├── index.ts                # entrypoint: starts HTTP listener
    │   ├── app.ts                  # Express app (exported for tests)
    │   ├── db.ts                   # mysql2 connection pool
    │   ├── errors.ts               # ApiError + code → HTTP status map
    │   ├── validation.ts           # register + amount validators
    │   ├── repositories/
    │   │   └── customers.repo.ts   # all SQL lives here
    │   ├── services/
    │   │   └── accounts.service.ts # business rules (lockout, R10, precision)
    │   ├── routes/
    │   │   └── accounts.routes.ts  # HTTP handlers
    │   └── middleware/
    │       └── error.middleware.ts # central error handler
    └── tests/
        └── api.test.ts             # 12 edge-case tests
The layering is deliberate: routes handle HTTP only, services hold business logic, repositories hold SQL. Each layer is independently testable.
