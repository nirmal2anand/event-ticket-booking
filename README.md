# 🎟️ Event Ticket Booking System

A full-stack app for finding events and booking tickets, built as a TDD kata. Users can register, search upcoming events, book tickets and cancel bookings. Admins can manage events and seats.

## Contents
1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Clone and Run](#clone-and-run)
4. [Demo Accounts](#demo-accounts)
5. [Architecture](#architecture)
6. [Business Rules](#business-rules)
7. [API Reference](#api-reference)
8. [Running Tests](#running-tests)
9. [Test Report](#test-report)
10. [Screenshots](#screenshots)
11. [My AI Usage](#my-ai-usage)
12. [Known Limitations](#known-limitations)

## Features

**Users**
- Register and log in (JWT authentication)
- Browse upcoming events
- Search by name, venue, category, date range and price range
- Book tickets (the Book button is disabled for sold-out or started events)
- View "My Bookings" and cancel bookings that can still be cancelled

**Admins**
- Add, update and delete events
- Add seats to an event

## Tech Stack

| Area | Technology |
|---|---|
| Backend | Node.js, TypeScript, Express |
| Database | SQLite (file database) with Prisma ORM |
| Auth and validation | JWT, bcrypt, Zod |
| Frontend | React, Vite, TypeScript, Tailwind CSS, React Router |
| Tests | Jest and Supertest (backend), Vitest and React Testing Library (frontend) |

## Clone and Run

**You need:** [Node.js 20+](https://nodejs.org) and [Git](https://git-scm.com). No database install is needed, because SQLite is just a file.

```bash
git clone https://github.com/nirmal2anand/event-ticket-booking.git
cd event-ticket-booking
npm install
npm run dev
```

That's all. `npm install` installs the backend and frontend. `npm run dev` creates the `.env` files and the database, adds sample data on the first run, and starts both servers.

| Part | Address |
|---|---|
| App (frontend) | http://localhost:5173 |
| API (backend) | http://localhost:3000/api |
| Health check | http://localhost:3000/api/health |

Stop the app with `Ctrl+C`. The first start takes a little longer because it sets up the database.

<details>
<summary>Environment variables (created automatically, edit only if needed)</summary>

`backend/.env`

| Variable | Meaning | Default |
|---|---|---|
| `PORT` | API port | `3000` |
| `DATABASE_URL` | Main database file | `file:./dev.db` |
| `DATABASE_URL_TEST` | Test database file | `file:./test.db` |
| `JWT_SECRET` | Secret for signing tokens | generated |
| `JWT_EXPIRES_IN` | Token lifetime | `1d` |
| `CORS_ORIGIN` | Allowed frontend address | `http://localhost:5173` |

`frontend/.env`

| Variable | Meaning | Default |
|---|---|---|
| `VITE_API_URL` | Backend API address | `http://localhost:3000/api` |

Restart `npm run dev` after changing any `.env` file.
</details>

## Demo Accounts

Created by the seed script.

| Role | Email | Password |
|---|---|---|
| Admin | _from `backend/prisma/seed.ts`_ | _from `seed.ts`_ |
| User | _from `backend/prisma/seed.ts`_ | _from `seed.ts`_ |

## Architecture

```
Route → Middleware (auth, validation) → Controller → Service → Repository → SQLite
```

- **Controllers** handle HTTP only.
- **Services** hold all business rules and receive dependencies through constructors.
- **Repositories** are the only layer that touches the database.
- **Clock abstraction** makes time-based rules (past events, cancellation) testable.
- **Transactions** keep seat counts correct when booking or cancelling, so seats never go below zero.
- Prices are stored as whole numbers in minor units (for example paise or cents).

```
event-ticket-booking/
├── backend/    # API: prisma/, src/modules (auth, events, bookings), middleware, errors, lib
├── frontend/   # React app: api, components, context, pages, routes, utils
├── scripts/    # setup script run by npm run dev
├── docs/       # screenshots and test reports
├── prompts/    # raw AI chat history
└── README.md
```

## Business Rules

| Rule | Behaviour |
|---|---|
| Unique event code | A duplicate code is rejected on create and update (`409`) |
| Ticket count | Must be a whole number from 1 up to the seats available; otherwise rejected and seats stay unchanged |
| No past events | Events that have started cannot be booked |
| Booking record | Stores user, event, tickets, total price (price at booking time × tickets), booking time and status |
| Cancellation | Owner only, only before the event starts, seats are returned, cannot be cancelled twice |
| Admin actions | Create, update, delete and add seats are admin-only |

## API Reference

All endpoints except register and login need the header `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register |
| POST | `/api/auth/login` | Public | Log in, receive a JWT |
| POST | `/api/events` | Admin | Create an event |
| GET | `/api/events` | User | List upcoming events |
| GET | `/api/events/search` | User | Search: `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice` |
| PUT | `/api/events/:id` | Admin | Update an event |
| DELETE | `/api/events/:id` | Admin | Delete an event |
| POST | `/api/events/:id/book` | User | Book tickets: `{ "tickets": 2 }` |
| POST | `/api/events/:id/add-seats` | Admin | Add seats: `{ "seats": 50 }` |
| GET | `/api/bookings/me` | User | My bookings |
| POST | `/api/bookings/:id/cancel` | User | Cancel my booking |

Errors use one format:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "tickets must be a whole number of at least 1" } }
```

## Running Tests

```bash
cd backend
npm test                 # run once
npm run test:coverage    # with coverage

cd ../frontend
npm test
npm run test:coverage
```

Tests use a separate `test.db` database, so your development data is never touched.

## Test Report

Full output is saved in [`docs/test-report/`](docs/test-report/).

| Suite | Tests | Passed | Failed | Coverage |
|---|---|---|---|---|
| Backend | _ | _ | _ | _% |
| Frontend | _ | _ | _ | _% |

## Screenshots

| Screen | Image |
|---|---|
| Register | ![Register](docs/screenshots/register.png) |
| Events | ![Events](docs/screenshots/event.png) |
| My Bookings | ![My bookings](docs/screenshots/showbooked.png) | |

## My AI Usage

**Tools used**
- _(list every tool, for example GitHub Copilot and Claude)_

**How I used them**
- _(what you used each one for, what you reviewed, what you changed by hand)_

**Reflection**
- _(what got faster, what the AI got wrong and how you caught it, what you learned)_

Every AI-assisted commit has a `Co-authored-by:` trailer. The full, unedited chat history is in [`prompts/`](prompts/).

## Known Limitations

- The admin table shows upcoming events only.
- SQLite allows one write at a time. It is enough for this project, and the code can move to PostgreSQL by changing the Prisma provider and connection string.