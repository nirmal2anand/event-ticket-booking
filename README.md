# 🎟️ Event Ticket Booking System

A full-stack app for finding events and booking tickets, built as a TDD kata. Users can register, search upcoming events, book tickets and cancel bookings. Admins can manage events and seats.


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

Live Url - https://event-ticket-booking-pearl.vercel.app/login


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
| Events | ![Events](docs/screenshots/events.png) |
| My Bookings | ![My bookings](docs/screenshots/showbooked.png) | |

## My AI Usage

## My AI Usage

**Tools used**
- **Claude (chat):** planning and guidance.
- **GitHub Copilot (agent mode in VS Code):** writing the tests and the code.

**How I used them**
- I gave Claude the assessment PDF. It helped me turn it into an architecture plan, a list of business rules, and a step-by-step build order with a ready-made prompt for each small part.
- I used Claude to choose the stack. I picked Node, TypeScript and Express, with SQLite instead of PostgreSQL because it needs no Docker or database install and the brief allows it.
- I sent Copilot one small part at a time, such as "write only the failing tests for registration." I checked that the tests failed, committed them, then asked for the code, checked that they passed, and committed again. This gave me the Red, Green, Refactor history.
- I wrote and ran every commit myself in PowerShell. I used a small helper that adds the `Co-authored-by:` trailer, and I committed after reading the changes and running the tests.

**Reflection**
- **What got faster:** boilerplate, test setup, and repeated code such as schemas, services, and form pages. Writing tests first in small steps kept each change easy to review.
- **What went wrong:**
  - Copilot kept running `npm run dev` and watch-mode tests, which never finish, so it got stuck waiting. I fixed this by making the test scripts run once and by adding a `.github/copilot-instructions.md` file with rules for it.
  - Registration failed with a 404 because the frontend pointed at port 4000 while my backend ran on port 3000. I found it by checking `backend/.env` and the Network tab in the browser, then fixed `VITE_API_URL`.
  - My first README still described PostgreSQL and Docker after I switched to SQLite, so I rewrote it to match the real setup.
- **What I learned:** AI output needs checking. I ran the tests and the app myself, and I read the code before committing. I also learned how to prevent overselling with a database transaction, and how a `Clock` makes time-based rules testable.
- **What I would do differently:** I'd write the project rules for Copilot at the start, and I'd confirm the ports and `.env` files before building the frontend.

Every AI-assisted commit has a `Co-authored-by:` trailer. The full, unedited chat history is in [`prompts/`](prompts/).

## Known Limitations

- The admin table shows upcoming events only.
- SQLite allows one write at a time. It is enough for this project, and the code can move to PostgreSQL by changing the Prisma provider and connection string.
