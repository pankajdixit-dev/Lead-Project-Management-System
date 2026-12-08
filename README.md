# Lead & Project Management System

A focused, full-stack SaaS web application built for small software development teams to manage incoming business leads, convert qualified leads into client projects, and monitor live pipeline and delivery metrics from a single admin dashboard.

All monetary values (Lead estimated budgets and Project budgets) are stored and displayed in **Indian Rupees (INR, `₹`)** using Indian number formatting (`en-IN`, e.g., `₹1,25,000`).

---

## Technology Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router DOM, Axios, Lucide React
- **Backend**: Node.js, Express.js, REST API, JWT (`jsonwebtoken`), Password Hashing (`bcryptjs`)
- **Database**: PostgreSQL with Prisma ORM (`@prisma/client`, `prisma`)

---

## Key Features

- **Admin Authentication**: Secure JWT login with `bcryptjs` password hashing, protected backend APIs, and protected React routes (no public registration).
- **Dashboard Analytics**: Real-time KPI cards, SVG donut & horizontal bar charts (Leads by Status, Leads by Source, Projects by Status, Project Priority Distribution), Recent Leads, Recent Projects, Upcoming Lead Follow-ups, and Upcoming Project Deadlines.
- **Lead Management**: Full CRUD with auto-generated Lead IDs (`LD-0001`), search (name, company, email, phone, service), status & source filters, sorting, pagination, and Lead Details view.
- **Project Management**: Full CRUD with auto-generated Project IDs (`PRJ-0001`), search (project name, client, company, description), status & priority filters, sorting, pagination, `0–100%` progress tracking, and Project Details view.
- **Lead-to-Project Conversion**: One-click transactional conversion (`POST /api/leads/:id/convert`) from Lead Details with pre-filled client info, confirmation review, automatic status update to `Converted`, and duplicate-conversion prevention (at most one Project per Lead).

---

## Project Structure

```text
Lead-Project-Management-System/
├── backend/
│   ├── prisma/
│   │   ├── migrations/        # Prisma PostgreSQL migrations
│   │   ├── schema.prisma      # User, Lead, Project models
│   │   └── seed.js            # Admin account seed script
│   ├── src/
│   │   ├── config/            # Database & environment config
│   │   ├── controllers/       # Express route controllers
│   │   ├── middleware/        # JWT auth & error handling
│   │   ├── routes/            # REST API route definitions
│   │   ├── services/          # Business logic & Prisma queries
│   │   ├── utils/             # Constants, validators, JWT, AppError
│   │   ├── app.js             # Express app setup
│   │   └── server.js          # Server entry point
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/        # Reusable UI, forms, tables, dashboard cards/charts
│   │   ├── context/           # AuthContext
│   │   ├── hooks/             # useAuth hook
│   │   ├── layouts/           # Responsive dark sidebar + top header layout
│   │   ├── pages/             # Auth, Dashboard, Leads, Projects, Settings pages
│   │   ├── services/          # Axios API clients
│   │   ├── utils/             # Currency (INR en-IN), date, and ID formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## Prerequisites

- **Node.js** (v18+ or v24+) and **npm**
- **PostgreSQL** (running locally on port `5432`, or an accessible PostgreSQL instance)

---

## Setup & Installation

### 1. Install Dependencies

Install backend and frontend packages in separate terminals or sequentially:

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment Variables

#### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and fill in your local credentials (never commit `backend/.env`):

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/lead_project_db?schema=public"
JWT_SECRET="replace_with_a_strong_random_secret"
JWT_EXPIRES_IN="1d"
PORT=5000
FRONTEND_URL="http://localhost:5173"
ADMIN_NAME="System Admin"
ADMIN_EMAIL="admin@leadmanager.local"
ADMIN_PASSWORD="your-strong-admin-password"
```

#### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

> **Security Note**: Never place `DATABASE_URL`, `JWT_SECRET`, or `ADMIN_PASSWORD` in any frontend file or commit `.env` files to version control.

### 3. Database Setup & Prisma Migrations

From the `backend/` directory:

```bash
# Generate Prisma Client
npm run prisma:generate

# Apply database migrations (creates tables and applies schema updates)
npx prisma migrate deploy
```

*(During active schema development, use `npm run prisma:migrate` / `npx prisma migrate dev`.)*

### 4. Seed the Initial Admin User

Ensure `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (minimum 8 characters) are set in `backend/.env`, then run:

```bash
cd backend
npm run prisma:seed
```

---

## Running the Application

Start the backend and frontend servers in two separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend
npm run dev
```

```bash
# Terminal 2 — Frontend UI (http://localhost:5173)
cd frontend
npm run dev
```

### Production Build (Frontend)

```bash
cd frontend
npm run build
```

---

## REST API Reference

All routes except `/api/health` and `/api/auth/login` require `Authorization: Bearer <token>`.

| Module | Method | Endpoint | Description |
|---|---|---|---|
| Health | `GET` | `/api/health` | Check API & PostgreSQL connectivity |
| Auth | `POST` | `/api/auth/login` | Admin login (returns JWT & user) |
| Auth | `GET` | `/api/auth/me` | Get authenticated admin profile |
| Leads | `GET` | `/api/leads` | List leads (search, status/source filter, sort, pagination) |
| Leads | `GET` | `/api/leads/:id` | Get single lead details |
| Leads | `POST` | `/api/leads` | Create a new lead |
| Leads | `PUT` | `/api/leads/:id` | Update lead |
| Leads | `DELETE` | `/api/leads/:id` | Delete lead |
| Conversion | `POST` | `/api/leads/:id/convert` | Transactional Lead-to-Project conversion |
| Projects | `GET` | `/api/projects` | List projects (search, status/priority filter, sort, pagination) |
| Projects | `GET` | `/api/projects/:id` | Get single project details |
| Projects | `POST` | `/api/projects` | Create a new project |
| Projects | `PUT` | `/api/projects/:id` | Update project & progress |
| Projects | `DELETE` | `/api/projects/:id` | Delete project |
| Dashboard | `GET` | `/api/dashboard/stats` | Live KPIs & chart distributions |
| Dashboard | `GET` | `/api/dashboard/recent-leads` | Latest leads |
| Dashboard | `GET` | `/api/dashboard/recent-projects` | Latest projects |
| Dashboard | `GET` | `/api/dashboard/upcoming-followups` | Upcoming lead follow-ups |
| Dashboard | `GET` | `/api/dashboard/upcoming-deadlines` | Upcoming project deadlines |
