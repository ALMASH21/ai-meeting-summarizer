# Meetly AI — Frontend

React + TypeScript + Vite client for Meetly AI, wired to the real Meetly AI
backend REST API (`../Backend`). Tailwind CSS, React Router 7, Lucide icons and
Recharts.

## What is real vs. simulated

| Area | Status |
| --- | --- |
| Accounts: register, sign in, password reset, session restore (`GET /auth/me`), sign out | **Real** — JWT stored in `localStorage` under `meetly.token.v1` |
| Meetings list, create, read, update (title, notes, …), delete | **Real** — `GET/POST/PATCH/DELETE /api/v1/meetings` |
| Action items: toggle, edit (task, assignee, due date, completed), delete, add | **Real** — `/api/v1/meetings/:id/action-items` |
| Summary regeneration | **Real** — `POST /api/v1/meetings/:id/summary { force: true }`, then polls the meeting until the backend summariser finishes (`summaryStatus` → `completed` / `failed`) |
| Dashboard, notes, action-items and settings data | **Real** — derived from the signed-in user and the meetings loaded from the API |
| Recording audio capture, live transcript, processing steps, and the first summary written when a "recording" finishes | **Simulated in the browser** (`useRecordingSimulation`, `src/data/recording.ts`). The resulting meeting, transcript, notes, and action items are then saved to the backend through `POST /meetings` + `POST /meetings/:id/action-items` |
| Profile editing, avatar upload, workspace rename, plans/billing, account deletion | **Not available** — the backend has no such endpoints; the UI shows explanatory toasts or disabled controls instead of faking success |
| Settings preferences (Recording / Microphone / AI summarization panels) | Local UI state only — not persisted to the backend |

The AI summary shown right after a simulated recording is the text produced by
the recording simulation. Use **Regenerate** on the summary page to run the
backend summarisation pipeline (stub provider by default, OpenAI when
configured in the backend `.env`).

## Prerequisites

- Node.js 18+
- The backend running with MongoDB — see `../Backend/README.md`
  (defaults to `http://localhost:5000`, CORS origin `http://localhost:5173`).

## Getting started

```bash
# from Meetly AI/Frontend
cp .env.example .env      # optional: change VITE_API_BASE_URL
npm install
npm run dev               # http://localhost:5173
```

Environment variables (`.env`, see `.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:5000/api/v1` | Base URL of the Meetly backend API (include `/api/v1`) |
| `VITE_GOOGLE_CLIENT_ID` | — | Google OAuth 2.0 Web client ID for Google sign-in |

Set the same Google OAuth 2.0 Web client ID as `GOOGLE_CLIENT_ID` in
`Backend/.env`. Add `http://localhost:5173` as an authorized JavaScript origin
for local development in Google Cloud Console. Restart both servers after
changing environment files.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) and build the production bundle to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Oxlint (advisory React warnings only) |

## How the API layer works

- `src/lib/api.ts` is the single place that talks to the backend.
  - Reads `VITE_API_BASE_URL` (falling back to `http://localhost:5000/api/v1`).
  - Unwraps the backend envelope `{ success, data, meta? }` and turns
    `{ success: false, error }` responses into thrown `Error`s carrying the
    backend message, code and details.
  - Sends `Authorization: Bearer <token>` on authenticated calls.
  - A `401` on a token-bearing request clears the stored token and notifies the
    auth provider (except the login call itself, so a wrong password stays on
    the form as an inline error).
  - Normalizes server data into the frontend types in `src/types/index.ts`
    (for example backend `null` assignee / due date become `''`, rendered as
    "Unassigned" / "No due date").
- `src/hooks/useAuth.tsx` restores the session with `GET /auth/me` on boot and
  exposes `login`, `register`, `logout`.
- `src/hooks/useMeetings.tsx` loads every page of meetings on sign-in and
  exposes API-backed mutations. Updates are optimistic and roll back with an
  error toast if the API rejects them; all mutation methods resolve to
  `null` / `false` instead of throwing at callers.
- `src/pages/AuthPage.tsx` is the sign-in / create-account gate rendered for
  unauthenticated visitors; `src/App.tsx` only mounts the workspace (and its
  data provider) for a signed-in user.

## Project structure

```
src/
  App.tsx                 Auth gate + router + providers
  lib/api.ts              REST client, token handling, normalizers
  hooks/
    useAuth.tsx           Session state (login / register / logout / restore)
    useMeetings.tsx       API-backed meetings + action items store
    useRecordingSimulation.ts  Simulated recording state machine
    useToast.tsx          Toast notifications
  pages/                  Dashboard, Auth, PasswordReset, Recording, Summary,
                          Meetings, Notes, ActionItems, Settings, NotFound
  layouts/AppLayout.tsx   Sidebar + topbar + routed outlet + load-error banner
  components/             ui primitives + dashboard, meetings, recording,
                          summary, actions, settings feature folders
  data/recording.ts       Simulated transcript, processing steps, mics, people
  data/team.ts            Team member names for assignee selectors
  types/index.ts          Shared TypeScript models
  utils/                  format, export, activity series, newMeeting, cn
```

`ARCHITECTURE.txt` explains how the pieces fit together and how data flows;
`FEATURES.txt` is the feature-by-feature inventory, including known limits.

## Known limits

- No real audio capture or server-side transcription is wired yet: the
  recording page simulates a microphone session and writes a deterministic
  transcript before persisting the meeting via the REST API. The backend's
  Socket.IO realtime transcription endpoints exist but are not used by this UI.
- There is no endpoint for profile updates, avatar uploads, workspace naming,
  billing, or account deletion; those controls are disabled or explain the
  gap rather than pretending to save.
- The production bundle is a single chunk of roughly 1.1 MB (Recharts bundled
  eagerly); route-level code splitting has not been applied.
