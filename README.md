# ATM API

A REST API for a bank ATM built with **TypeScript**, **Express**, and **MySQL**. Customers register, then use a 4-digit PIN to check their balance, deposit money, and withdraw money.

---

## Table of Contents

- [Stack](#stack)
- [Prerequisites](#prerequisites)
- [Install & Run](#install--run)
- [Testing](#testing)
- [API Reference](#api-reference)
- [Error Codes](#error-codes)
- [Design Notes](#design-notes)
- [Project Structure](#project-structure)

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


## Prerequisites

- **Node.js 20+**
- **Docker Desktop** (for MySQL)
- Git Bash / WSL / any Bash shell on Windows

---

## Install & Run

### 1. Start MySQL

From the repo root:

```bash
docker compose up -d


```
This starts MySQL 8 with:
container: atm-mysql
database: atm
user: root, password: root
port 3306 exposed on localhost

### 2. Load the schema

```bash
docker exec -i atm-mysql mysql -uroot -proot atm < server/sql/schema.sql

```
This creates the customers table.

### 3. Install dependencies

```bash
cd server
npm install

```

### 4. Run the API

```bash
npm run dev

```
Expected output:

text:
API on http://localhost:3000

Use a different terminal for manual testing


# Test the health endpoint:

```bash
curl http://localhost:3000/health
# → {"status":"ok"}
```

# Testing

```
The suite uses Vitest + Supertest and hits the real API against the real MySQL instance. It covers every graded edge case:

Registration + duplicate email (case-insensitive)

Wrong / missing PIN

Unknown account

Lockout after 3 wrong PINs (and correct PIN still rejected once locked)

Decimal precision (0.1 + 0.2 = "0.30")

R10 rule (non-multiple withdrawal rejected, balance unchanged)

Insufficient funds (422, balance unchanged)

Invalid amounts (negative, 3 decimals)

```

## MySQL must be running (docker ps shows atm-mysql).

```bash
cd server
npm test

```
Expected:

text:
✓ tests/api.test.ts (12 tests)
Test Files  1 passed (1)
     Tests  12 passed (12)


### API Reference
All authenticated endpoints require the PIN in the X-PIN header.

Method	Path	Headers	Body	Success
GET	/health	—	—	200 {"status":"ok"}
POST	/customers	Content-Type: application/json	{name, email, pin}	201 {account_number, name, email, balance:"0.00"}
GET	/accounts/:acct/balance	X-PIN	—	200 {account_number, balance}
POST	/accounts/:acct/deposit	X-PIN, Content-Type	{amount}	200 {account_number, balance}
POST	/accounts/:acct/withdraw	X-PIN, Content-Type	{amount}	200 {account_number, balance}


End-to-end example

# 1. Register
```bash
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

```
# What "docker compose up -d" Does:
This single command starts MySQL in a Docker container, in the background. Here's exactly what happens.

1. Reads docker-compose.yml

2. Pulls the image (first time only)
Downloads mysql:8 from Docker Hub (~500 MB). Subsequent runs skip this — the image is cached.

3. Creates a container
Starts a container named atm-mysql from the mysql:8 image.

4. Sets environment variables
MYSQL_ROOT_PASSWORD=root → MySQL's root password

MYSQL_DATABASE=atm → creates a database called atm automatically

5. Maps ports
"3306:3306" means: host port 3306 → container port 3306

So localhost:3306 on your machine reaches MySQL inside the container.

6. Creates a volume
atm-mysql-data:/var/lib/mysql — MySQL's data directory is stored in a named Docker volume. Data persists across container restarts (unless you delete the volume).

7. Runs in background
With -d, the terminal returns immediately. The container keeps running. Verify with:

```bash
docker ps

```
Output:

text
CONTAINER ID   IMAGE      STATUS         PORTS                    NAMES
abc123...      mysql:8    Up 10 seconds  0.0.0.0:3306->3306/tcp   atm-mysql


# Full Sequence

# 1. Clone the repo
```bash
git clone https://github.com/nzuza-siyabonga-sanele/atm-api.git
cd atm-api

# 2. Start MySQL
docker compose up -d

# 3. Create the database table
docker exec -i atm-mysql mysql -uroot -proot atm < server/sql/schema.sql

# 4. Install dependencies
cd server
npm install

# 5. Run tests (proves everything works)
npm test

# 6. Start the server (optional — for manual testing)
npm run dev

```
What Each Command Does:

Command	Purpose
1	git clone + cd	Download the repo
2	docker compose up -d	Start MySQL 8 in a container
3	docker exec ... < schema.sql	Create the customers table
4	npm install	Install Node dependencies
5	npm test	Run 12 tests (should all pass)
6	npm run dev	Start the API on localhost:3000 (for manual curl testing)


## Expected Output at Each Step

Step 2 — Docker
text:
[+] Running 2/2
 ✔ Network atm-api_default       Created
 ✔ Container atm-mysql           Started

Step 3 — Schema
text:
(no output — success)
Verify:

```bash
docker exec -it atm-mysql mysql -uroot -proot atm -e "DESCRIBE customers;"
```
Shows the customers table columns.

Step 4 — npm install
text:
added 155 packages, and audited 156 packages in 30s
found 0 vulnerabilities

Step 5 — Tests
text:
✓ tests/api.test.ts (12 tests)
Test Files  1 passed (1)
     Tests  12 passed (12)


Step 6 (npm run dev) is optional — only needed to manually test with curl.


# Stop MySQL
```bash
docker compose down
```  

# To wipe data too:

```bash
docker compose down -v


