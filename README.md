# OpsPulse – Cloud Incident & Deployment Management Platform

A full-stack **MERN** application designed for engineering and DevOps teams to manage operational incidents, manually record software deployments, monitor service health, and analyze reliability trends through dashboards.

Built as a Software Developer Intern technical assessment for **Frigga Cloud Labs**.

## Tech Stack

**Frontend**

- React 18 + Vite (JavaScript)
- React Router DOM 7
- Axios (centralized API client with interceptors)
- Tailwind CSS
- Recharts (analytics charts)
- Lucide React (icons)

**Backend**

- Node.js + Express.js (JavaScript)
- MongoDB Atlas + Mongoose ODM
- `express-validator` for request validation
- `cors` and `dotenv`
- Automated integration testing using `node:test`, `supertest`, and `mongodb-memory-server`

## Core Modules

1. **Dashboard** – Operational KPIs, incident counts, deployment statistics, average resolution time, service health overview, recent incidents, and deployment activity.
2. **Incidents** – Incident lifecycle management, sequential incident keys (`INC-1001`), severity and status filters, search, engineer assignment, investigation timeline, resolution timestamps, and automatic resolution time calculation.
3. **Deployments** – Manual release tracking across Development, Staging, and Production environments, deployment status, filtering, release notes, and success/failure statistics. This MVP records deployment information manually and does not execute live CI/CD pipelines.
4. **Services** – Service catalog with Operational, Degraded, and Down health statuses, owner team tracking, editing, status controls, protected deletion, and service detail pages.
5. **Analytics** – Charts and statistics for incidents by severity and status, incident trends, deployment outcomes, environments, resolution time, and affected services.
6. **Settings** – Workspace preferences, engineering team directory management, and API/MongoDB health diagnostics.

## Project Structure

```text
opspulse/
├── backend/
│   ├── src/
│   │   ├── config/       # Database connection
│   │   ├── models/       # User, Service, Incident, Deployment, ActivityLog
│   │   ├── controllers/  # Business logic and aggregations
│   │   ├── routes/       # REST API routes
│   │   ├── validators/   # Request validation
│   │   ├── middleware/   # Error handling and validation
│   │   ├── utils/        # Helpers and seed utilities
│   │   ├── app.js
│   │   └── server.js
│   ├── scripts/
│   ├── tests/
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── utils/
│   └── .env.example
├── postman/
│   └── OpsPulse.postman_collection.json
├── .gitignore
└── README.md
```

## Local Setup Instructions

### Prerequisites

- Node.js 18 or later
- npm
- MongoDB local instance or a MongoDB Atlas cluster

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/opspulse.git
cd opspulse
```

### 2. Backend setup

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a template.

Configure your environment variables:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=your_mongodb_connection_string
CLIENT_URL=http://localhost:5173
```

Start the backend:

```bash
npm run dev
```

Verify the API at:

`http://localhost:5000/api/health`

### 3. Frontend setup

Open a second terminal:

```bash
cd frontend
npm install
```

Create a `.env` file using the frontend `.env.example` template.

Start the frontend:

```bash
npm run dev
```

Open:

`http://localhost:5173`

### 4. Optional database seeding

If you want to populate sample records, use the available seed scripts:

```bash
npm run seed
```

Run the reset-and-seed command only when you intentionally want to reset the database.

## REST API Overview

| Module      | Method                 | Endpoint                      |
| ----------- | ---------------------- | ----------------------------- |
| Health      | GET                    | `/api/health`                 |
| Services    | GET, POST              | `/api/services`               |
| Services    | GET, PUT, DELETE       | `/api/services/:id`           |
| Services    | PATCH                  | `/api/services/:id/status`    |
| Incidents   | GET, POST              | `/api/incidents`              |
| Incidents   | GET, PUT, DELETE       | `/api/incidents/:id`          |
| Incidents   | PATCH                  | `/api/incidents/:id/status`   |
| Incidents   | PATCH                  | `/api/incidents/:id/assign`   |
| Incidents   | POST                   | `/api/incidents/:id/updates`  |
| Deployments | GET, POST              | `/api/deployments`            |
| Deployments | GET, DELETE            | `/api/deployments/:id`        |
| Deployments | PATCH                  | `/api/deployments/:id/status` |
| Analytics   | GET                    | `/api/analytics/overview`     |
| Analytics   | GET                    | `/api/analytics/incidents`    |
| Analytics   | GET                    | `/api/analytics/deployments`  |
| Users       | GET, POST, PUT, DELETE | `/api/users`                  |
| Activity    | GET                    | `/api/activity`               |

Import `postman/OpsPulse.postman_collection.json` into Postman to test the API endpoints.

## Testing and Verification

The following checks were completed during development:

| Verification               | Result                 |
| -------------------------- | ---------------------- |
| Backend integration tests  | 13 passed, 0 failed    |
| Frontend production build  | Successful             |
| Backend dependency audit   | 0 vulnerabilities      |
| Frontend dependency audit  | 0 vulnerabilities      |
| MongoDB Atlas connection   | Successfully connected |
| API health check           | Healthy                |
| Manual application testing | Completed              |

The backend integration tests use an in-memory MongoDB instance.

Run backend tests:

```bash
cd backend
npm test
```

Build the frontend:

```bash
cd frontend
npm run build
```

## Screenshots

Application screenshots will be added here.

Suggested screenshots:

- Dashboard overview
- Incident management and incident details
- Service catalog
- Deployment management
- Analytics dashboard

## AI-Assisted Development Experience

Code0, the AI development extension specified for the assessment, was installed and connected during development.

An attempt was made to perform a backend repository review. However, repository discovery failed and the free AI provider request quota was exhausted before the review could be completed.

No successful Code0-generated code changes or completed Code0 review tasks are being claimed.

Application development, debugging, integration testing, database verification, and feature testing were completed through the development workflow and independent manual verification.

## Known Limitations

- Deployment records are managed manually; there is no live CI/CD integration.
- The application does not currently integrate with external cloud monitoring providers.
- Production-grade authentication and role-based access control are not implemented.
- MongoDB Atlas or a local MongoDB instance must be configured before running the application.

## Future Enhancements

- Authentication and role-based access control.
- Automated CI/CD pipeline integrations.
- Real-time monitoring and incident notifications.
- Cloud provider integrations.
- Advanced operational analytics.

## Author

**Takkalapally Sathwik**

Software Developer Intern Assessment Project

---

**OpsPulse – Bringing incident management, deployment tracking, and service visibility into one workspace.**
