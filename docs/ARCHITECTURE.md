# LeadGenius AI — Architecture Overview

## 1. System Architecture
LeadGenius AI is built as a **modular monolith** using TypeScript across both the React frontend and Express backend, backed by MongoDB Atlas (Mongoose ODM) and Google Gemini (`@google/genai`).

- **Client (`client/`)**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui design tokens, React Router, TanStack Query, React Hook Form + Zod, Recharts, and Lucide icons.
- **Server (`server/`)**: Node.js, Express, TypeScript, Mongoose ODM, Zod validation, JWT in HTTP-only cookies, Helmet, CORS, and express-rate-limit.
- **API Versioning**: All endpoints are mounted under `/api/v1`.

## 2. Multi-Tenancy & Isolation Strategy
- Every workspace-owned collection (`Lead`, `Contact`, `Company`, `Pipeline`, `PipelineStage`, `Task`, `Activity`, `Automation`, `AIInsight`, `Notification`, `AuditLog`) stores a required `tenantId` (`ObjectId` referencing `Workspace`).
- `tenantId` is **never** accepted from client payloads; it is derived strictly on the server from the authenticated user's verified `Membership` record.
- Compound indexes on `{ tenantId: 1, ... }` ensure fast, tenant-scoped queries.

## 3. Security Baseline
- Zod-validated environment configuration (`src/config/env.ts`) prevents startup with invalid or missing production secrets.
- HTTP security headers via `helmet`, strict CORS allowlist (`CLIENT_URL`), JSON payload size limits (`2mb`), and global API rate limiting.
- Standardized error responses (`src/middleware/errorHandler.ts`) suppress stack traces in production.
