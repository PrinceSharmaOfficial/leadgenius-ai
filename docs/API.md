# LeadGenius AI — REST API v1 Reference

Base URL: `/api/v1`

All responses follow a consistent JSON envelope:
```json
{
  "success": true,
  "message": "...",
  "data": {}
}
```

Workspace-scoped routes require HTTP-only authentication cookies (`lg_access_token`) and resolve `tenantId` strictly from the authenticated user's verified `Membership` (never from client payloads).

## Health
- `GET /health` — Server and database connectivity status.

## Authentication (`/auth`)
- `POST /auth/register` — Register user and auto-create initial `Owner` workspace.
- `POST /auth/login` — Authenticate and set HTTP-only JWT cookies.
- `POST /auth/logout` — Clear auth and workspace cookies.
- `GET /auth/me` — Return current user, workspaces, and active workspace.
- `POST /auth/refresh` — Rotate access/refresh tokens.
- `POST /auth/forgot-password` — Generate password reset token.
- `POST /auth/reset-password` — Reset password with valid token.
- `PATCH /auth/profile` — Update authenticated user profile.

## Workspaces (`/workspaces`)
- `GET /workspaces` — List active workspaces for authenticated user.
- `POST /workspaces` — Create a new workspace (`Owner`).
- `POST /workspaces/:id/switch` — Switch active workspace context.

## Leads (`/leads`)
- `GET /leads` — Search, filter, sort, and paginate leads.
- `POST /leads` — Create lead (triggers active `lead.created` automations).
- `GET /leads/:id` — Get lead details and activity timeline.
- `PATCH /leads/:id` — Update lead (triggers `lead.stage_changed` on status change).
- `DELETE /leads/:id` — Soft-delete lead.
- `POST /leads/:id/assign` — Assign lead to active workspace member (triggers `lead.assigned` + notification).
- `PATCH /leads/:id/stage` — Move lead pipeline stage.
- `POST /leads/:id/activities` — Log note/call/email/meeting activity.
- `POST /leads/bulk` — Bulk status update or soft delete.
- `GET /leads/export` — Export filtered leads as CSV.

## Contacts & Companies (`/contacts`, `/companies`)
- `GET /contacts`, `POST /contacts`, `PATCH /contacts/:id`, `DELETE /contacts/:id`
- `GET /companies`, `POST /companies`, `PATCH /companies/:id`, `DELETE /companies/:id`

## Pipelines & Tasks (`/pipelines`, `/tasks`)
- `GET /pipelines` — Get workspace pipeline and stages (auto-seeds 7 default stages).
- `PUT /pipelines/:id/stages` — Customize pipeline stages.
- `GET /tasks`, `POST /tasks`, `PATCH /tasks/:id`, `PATCH /tasks/:id/toggle` (spawns recurring tasks), `DELETE /tasks/:id`

## Analytics (`/analytics`)
- `GET /analytics/overview` — Real KPI totals, conversion rate, pipeline value, overdue tasks, and recent activity.
- `GET /analytics/conversion` — Stage funnel and lead source conversion breakdown.
- `GET /analytics/revenue` — 6-month won vs. active pipeline revenue series.
- `GET /analytics/team` — Per-member assigned, converted, and open-task metrics.

## Gemini AI (`/ai`)
- `POST /ai/lead-score/:id` — Transparent CRM signal lead score (`Hot` / `Warm` / `Cold`).
- `POST /ai/generate-email` — Personalized email draft (`requiresApproval: true`).
- `POST /ai/summarize/:id` — Customer history, requirements, objections, and next action.
- `POST /ai/suggest-followup/:id` — Timing, channel, and message suggestion.
- `GET /ai/chat`, `POST /ai/chat` — Permission-checked AI Sales Assistant backed by real CRM records.
- `POST /ai/generate-proposal` — Structured client proposal generator.
- `POST /ai/workflow-assistant` — Natural-language to validated automation rule (`requiresApproval: true`).
- `GET /ai/insights`, `POST /ai/insights` — Workspace AI usage and business insights.

## Automations & Notifications (`/automations`, `/notifications`)
- `GET /automations`, `POST /automations`, `PATCH /automations/:id`, `DELETE /automations/:id`
- `POST /automations/:id/activate` (`Owner`/`Admin`) — Approve and toggle active state.
- `POST /automations/:id/run` — Execute rule on demand.
- `GET /automations/:id/executions` — Execution logs with retry count and status.
- `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/mark-all-read`

## Team, Audit Logs & Billing (`/settings`)
- `GET /settings/team`, `POST /settings/team/invite`, `PATCH /settings/team/:membershipId/role`, `PATCH /settings/team/:membershipId/status`, `DELETE /settings/team/:membershipId`
- `GET /settings/audit-logs` (`Owner`/`Admin`)
- `GET /settings/billing`, `POST /settings/billing/subscribe`, `POST /settings/billing/cancel`
