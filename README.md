# NEXUS — Real-Time DevOps Intelligence

Production-style MERN command-center for simulated service monitoring, incident management, deployments, infrastructure topology, analytics, activity auditing, team roles, settings, JWT auth, and Socket.IO updates.

## Demo accounts
- admin@nexus.dev / Password123! — Admin
- devops@nexus.dev / Password123! — DevOps Engineer
- developer@nexus.dev / Password123! — Developer
- viewer@nexus.dev / Password123! — Viewer

## Stack
React/Vite, JSX, Tailwind CSS dependency, Framer Motion, React Router, Axios, Recharts, Lucide, React Flow, Socket.IO; Node.js, Express, MongoDB Atlas, Mongoose, JWT, bcryptjs, Helmet, rate limiting, Express Validator.

## Setup
1. Create `server/.env` from `server/.env.example`.
2. Set `MONGODB_URI` to a MongoDB Atlas connection string and `JWT_SECRET` to a long random value.
3. Run `npm install --prefix server`, `npm install --prefix client`, then `npm run seed --prefix server`.
4. Run `npm run dev --prefix server` and `npm run dev --prefix client`.

Root helper: `npm install` then `npm run dev` after adding the workspace concurrently package.

## MongoDB credentials
No database credentials are included or invented. The operator must provide an Atlas URI. Seed scripts require the URI in `server/.env`.

## Metrics
Telemetry is explicitly generated and labeled simulated data. `/api/metrics` exposes timestamped CPU, memory, response, request, error, and uptime metrics.

## API
Health, auth, dashboard, services, incidents, deployments, analytics, infrastructure, activity, team, notifications, metrics, and settings REST endpoints are implemented under `/api`. JWT Bearer authentication is required except auth registration/login.

## Tests
Run `npm test --prefix server` for backend Node test smoke coverage. Run `npm run build --prefix client` for frontend production verification.

## Code0 documentation
Code0-compatible VS Code workflow was used as an editing and verification aid for project structure, code generation, diagnostics, refactoring, and build troubleshooting. Independent verification included builds, source review, package scripts, and backend route startup checks. No AI assistance result should be considered a substitute for database credentials or live runtime testing.

## Known limitation
MongoDB Atlas credentials and the live browser session were not available in the workspace, so live Atlas and end-to-end browser results must be completed by the operator with their own connection and environment.
