# Bridgeon Morning Hub

React + Vite frontend for Bridgeon's morning session workflow. The app starts in demo mode with local fixture data; the Django REST API can be enabled by changing `mock` in `src/api/index.js` and setting `VITE_API_URL`.

## Run locally

```sh
npm install
npm run dev
```

The login screen offers Intern, Advisor and Admin demo profiles. JWT access and refresh token handling is in `src/api/client.js`; DRF snake_case response conversion is centralized there. TanStack Query owns screen data and is ready for polling on live picker state. Date keys use `YYYY-MM-DD`; display parsing pins to local noon to avoid UTC date drift.

## Screens included

Role-aware dashboard, session calendar, three-day morning plan, extension request center, live random picker, schedule view, admin people/holiday/settings/audit views, analytics and private notifications. Picker is a vertical spinning box, with reduced motion support. Intern UI masks other intern names in plan and calendar; backend filtering remains required.

## API endpoints assumed — confirm with the Django backend

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/token/` | JWT login |
| POST | `/auth/token/refresh/` | Refresh access token |
| GET | `/dashboard/` | Role scoped dashboard aggregates |
| GET | `/sessions/?from=&to=` | Session days and slots |
| GET/POST | `/sessions/{id}/assign/` | Assign or update a slot |
| POST | `/sessions/{id}/swap/` | Swap two assignments |
| POST | `/sessions/{id}/auto-fill/` | Fill from ordered rotation queue |
| POST | `/sessions/{id}/lock/` | Lock a day |
| GET/POST | `/extensions/` | Request history/create request |
| POST | `/extensions/{id}/decision/` | Approve/reject/comment |
| GET | `/picker/state/?date=` | Shared live picker state |
| POST | `/picker/attendance/` | Mark or import attendance |
| POST | `/picker/spin/` | Server selected winner; acquire one-spin lock |
| POST | `/picker/confirm/` | Commit pick and notify recipients |
| POST | `/picker/undo/` | Undo last pick with required reason |
| GET/PATCH | `/notifications/` | Recipient scoped notices/read state |
| GET/POST/PATCH | `/advisors/` | Advisor management and queue ordering |
| GET/POST/PATCH | `/interns/` | Intern management, move and bulk import |
| GET/POST/DELETE | `/holidays/` | Holiday and working day management |
| GET/PATCH | `/settings/` | Extension/notice/template rules |
| GET | `/audit-log/` | Admin full log, advisor own group log |
| GET | `/analytics/` | Participation and fairness metrics |

Every route above is an assumption marked for backend confirmation. The API facade lists the initial endpoint map in `src/api/index.js`.

## Backend enforcement notes

- Enforce role permissions and ownership on every endpoint. Filter intern session and notification querysets at the API layer so intern responses never contain another intern's name or private assignment.
- Enforce the single-advisor membership rule, unique intern per day, advisor queue order, cycle/pending rules, working days and holiday locks on the server.
- The picker endpoint chooses the winner server-side and holds an atomic per-day spin lock. Attendance, slot order, duplicate picks, cycle progression and undo validation must be server controlled.
- Generate private notices per recipient, including assignment changes and exact slot/date. Only the recipient, their advisor where needed and authorized admins can read them.
- Log edits, overrides, lock changes, extension decisions and undo operations with actor, timestamp, reason and before/after values.
- Return schema-validated payloads for users, days, slots, requests and notifications; add Zod response schemas before switching the API facade out of fixture mode.

## Source map

`src/api` contains the Axios client and API facade; `src/auth` and `src/hooks` are reserved extension points; `src/components` contains shared layout and screen UI in this starter; `src/features` is reserved for future extraction; `src/types/models.js` documents data shapes; `src/mocks/data.js` holds fixtures; `src/lib` holds shared constants/date helpers.
