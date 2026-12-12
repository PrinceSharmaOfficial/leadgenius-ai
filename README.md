# LeadGenius AI

> "Turn Every Lead Into an Opportunity."

AI-powered multi-tenant CRM SaaS platform built with React, TypeScript, Vite, Tailwind CSS, Node.js, Express, MongoDB, and Google Gemini.

## Project Structure

```
leadgenius-ai/
├── client/          # React + TypeScript + Vite + Tailwind CSS
├── server/          # Node.js + Express + TypeScript + Mongoose
├── docs/            # Architecture & API documentation
├── README.md
└── .gitignore
```

## Quick Start (Local Development)

### 1. Backend
```bash
cd server
cp .env.example .env
npm install
npm run dev
```
Health check: `GET http://localhost:5000/api/v1/health`

### 2. Frontend
```bash
cd client
cp .env.example .env
npm install
npm run dev
```
App URL: `http://localhost:5173`

## Development Progress Checklist

- [x] **Phase 1**: Architecture and repository setup
- [x] **Phase 2**: Premium UI design system and application shell
- [x] **Phase 3**: Authentication, workspace and membership
- [x] **Phase 4**: Lead, contact and company management
- [x] **Phase 5**: Sales pipeline and tasks
- [x] **Phase 6**: Dashboard and analytics
- [x] **Phase 7**: Gemini AI integration
- [x] **Phase 8**: AI sales assistant and lead scoring
- [ ] **Phase 9**: Automation engine and notifications
- [ ] **Phase 10**: Team management and audit logs
- [ ] **Phase 11**: SaaS billing and subscription plans
- [ ] **Phase 12**: Security, testing, optimization and deployment
