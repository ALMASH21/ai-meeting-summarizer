# Meetly AI Backend - README

AI Meeting Summarizer ka backend: Node.js + Express + MongoDB + Socket.IO +
Redis/BullMQ (MERN + realtime), **Phases 1-6 complete** - authentication,
meeting CRUD (strict ownership), real-time recording/transcription, background
job processing, AI summaries, search, exports, object storage, monitoring aur
security hardening.

Companion docs: `ARCHITECTURE.txt` (kaise kaam karta hai) aur `PROGRESS.txt`
(phase status + har phase ka report).

---

## 1. Requirements

| Tool       | Version   | Note                                    |
|------------|-----------|-----------------------------------------|
| Node.js    | >= 18     | dev machine par 22 chal raha hai        |
| npm        | >= 9      |                                          |
| Docker     | optional  | local MongoDB/Redis ke liye              |

`npm test` ke liye **Docker ki zaroorat nahi** - tests ek in-memory MongoDB
(khud download hoti hai) par chalte hain aur queue inline rehta hai. Redis sirf
`QUEUE_DRIVER=bullmq` ke saath chahiye.

---

## 2. Setup

```bash
cd "Meetly AI/Backend"

# 1) dependencies
npm install

# 2) environment file banao (secrets yahin hote hain, git mein kabhi nahi)
copy .env.example .env
#    -> JWT_SECRET zaroor badlo (neeche command hai)

node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 3) MongoDB start karo (Redis bhi start ho jayega - bullmq ke liye)
docker compose up -d
```

`.env` mein sabse zaroori cheezein:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/meetly
JWT_SECRET=<random hex from step 2>
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173   # Vite dev server
GOOGLE_CLIENT_ID=<OAuth 2.0 Web client ID> # optional; enable Google sign-in

# Optional: password-reset email over SMTP (Gmail requires an App Password)
FRONTEND_URL=http://localhost:5173
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<your-email@gmail.com>
SMTP_PASS=<your-16-character-app-password>

# Phase 3: speech-to-text
STT_PROVIDER=stub        # stub (offline, default) | openai (real Whisper API)
STT_MODEL=whisper-1
MAX_AUDIO_BYTES=26214400 # per-recording budget (25MB, engine upload cap)

# Phase 4: background jobs
QUEUE_DRIVER=inline      # inline (dev/test, no Redis) | bullmq (production)
REDIS_URL=redis://127.0.0.1:6379
QUEUE_ATTEMPTS=3
QUEUE_BACKOFF_MS=2000

# Phase 5: AI summaries
AI_PROVIDER=stub         # stub (offline, default) | openai
AI_MODEL=gpt-4o-mini

# Phase 6: audio storage
STORAGE_DRIVER=local     # local (storage/) | cloudinary | s3
KEEP_AUDIO=false         # true = successful recordings bhi rakho
# Cloudinary use karne ke liye STORAGE_DRIVER=cloudinary set karke:
# CLOUDINARY_CLOUD_NAME=...
# CLOUDINARY_API_KEY=...
# CLOUDINARY_API_SECRET=...
# OPENAI_API_KEY=sk-...  # STT_PROVIDER=openai YA AI_PROVIDER=openai par zaroori
```

Cloudinary recordings `authenticated` delivery ke saath store hoti hain; API
signed, short-lived URL se processing ke liye audio read karti hai. Credentials
sirf backend `.env` mein rakhein.

Password reset ke liye SMTP settings configure karein. Gmail ke saath normal
account password nahi, Google Account se generated App Password use karein.
Reset links 30 minutes baad expire hote hain and only one time use ho sakte hain.

> API keys sirf server par rehti hain (`.env`) - frontend kabhi nahi dekhta.
> `STT_PROVIDER=openai` / `AI_PROVIDER=openai` bina `OPENAI_API_KEY` ke boot hi
> nahi hota (fail-fast config check). `QUEUE_DRIVER=bullmq` bina reachable
> Redis ke bhi boot fail hota hai, taaki recordings silently queue na hon.

---

## 3. Run

```bash
npm run dev     # auto-reload (node --watch) - API + in-process worker
npm start       # production-style
npm test        # jest (129 tests) - in-memory MongoDB, no Redis
```

Production queue (optional, recommended for scale):

```bash
# terminal 1 - API (does not need to run the worker itself)
QUEUE_DRIVER=bullmq npm start        # bash
# PowerShell: $env:QUEUE_DRIVER="bullmq"; npm start

# terminal 2 - standalone worker (same processors, separate process)
QUEUE_DRIVER=bullmq npm run worker   # bash
# PowerShell: $env:QUEUE_DRIVER="bullmq"; npm run worker
```

Worker API ke sockets ko Redis pub/sub se notify karta hai
(`summary:completed` etc.), isliye events dono processes ke beech kaam karte
hain.

Useful scripts:

```bash
npm run smoke         # live REST + Socket.IO end-to-end check (server chahiye)
npm run load          # latency percentiles (LOAD_REQUESTS, LOAD_CONCURRENCY)
npm run query-plans   # Mongo winning plan for list + text search
```

Health check:

```bash
curl http://localhost:5000/api/v1/health
# data.dependencies = { mongo, queue, storage, stt, ai }
```

---

## 4. API

Base URL: `http://localhost:5000/api/v1`

Har safar mein `Authorization: Bearer <token>` header bhejo (register/login
chhod kar).

### Auth

| Method | Path            | Body                                | Result                |
|--------|-----------------|-------------------------------------|-----------------------|
| POST   | `/auth/register`| `{name, email, password}`           | 201 `{user, token}`   |
| POST   | `/auth/login`   | `{email, password}`                 | 200 `{user, token}`   |
| POST   | `/auth/forgot-password` | `{email}`                    | 202 generic response  |
| POST   | `/auth/reset-password` | `{token, password}`             | 200 reset confirmation |
| GET    | `/auth/me`      | -                                   | 200 `{user}`          |

### Meetings

| Method | Path                                | Body / Query                                  |
|--------|-------------------------------------|-----------------------------------------------|
| GET    | `/meetings`                         | `?page=1&limit=10&sort=newest\|oldest&status=` |
| GET    | `/meetings/search`                  | `?q=roadmap&page=1&limit=10`                  |
| GET    | `/meetings/:id`                     | -                                             |
| GET    | `/meetings/:id/export`              | `?format=md\|txt\|json`                       |
| POST   | `/meetings`                         | `{title, date?, duration?, status?, ...}`     |
| PATCH  | `/meetings/:id`                     | any subset of the same fields                 |
| DELETE | `/meetings/:id`                     | -                                             |
| POST   | `/meetings/:id/summary`             | `{force?: boolean}` -> 202 queued             |
| POST   | `/meetings/:id/transcription/retry` | - -> 202 queued (stored audio re-run)         |
| POST   | `/meetings/:id/action-items`        | `{task, assignee?, dueDate?, completed?}`     |
| PATCH  | `/meetings/:id/action-items/:itemId`| `{completed}` ya `{task, assignee, dueDate}`  |
| DELETE | `/meetings/:id/action-items/:itemId`| -                                             |

`duration` hamesha **seconds** mein hota hai (frontend convention).

### Search

`GET /meetings/search?q=...` uses the MongoDB text index on
`title/summary/notes`; agar index abhi build nahi hua to regex fallback chalta
hai (500 nahi). Results owner-scoped hain, `meta.mode` batata hai kaunsa path
use hua (`text` | `regex`).

### Export

`GET /meetings/:id/export?format=md|txt|json` - `Content-Disposition:
attachment` ke saath file download hoti hai. Markdown mein summary, key points,
decisions, action items, notes aur transcript (timestamps ke saath) hote hain.

### Summary

`POST /meetings/:id/summary` 202 deta hai aur job queue karta hai; result
`socket summary:completed` aur `GET /meetings/:id` dono se milta hai.
Transcript na ho to 400; summary already ho aur `force` na ho to 409.
Regeneration par sirf **AI** action items replace hote hain - manually add kiye
gaye items preserve rehte hain.

### Monitoring

| Method | Path       | Note                                              |
|--------|------------|---------------------------------------------------|
| GET    | `/health`  | public; mongo/queue/storage/stt/ai dependency state |
| GET    | `/metrics` | authenticated; uptime + counters (no user data)   |

### Response envelope

```json
{ "success": true, "data": { "...": "..." }, "meta": { "page": 1, "total": 3 } }
```

```json
{ "success": false,
  "error": { "message": "Title is required",
             "code": "validation_error",
             "details": [{ "field": "body.title", "message": "..." }] } }
```

Ownership ke saare miss (foreign id / unknown id / deleted) **404** dete hain
- 403 nahi, taaki kisi aur ka meeting ID guess karke existence pata na chale.
Har response mein `x-request-id` header hota hai (incoming safe id echo hoti
hai, warna naya UUID) - logs isi se correlate karte hain.

---

## 5. Socket.IO API

Same port (`5000`), path `/socket.io`. Connect with the JWT:

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', { auth: { token } });

socket.emit('meeting:join', meetingId, (res) => console.log(res));
socket.emit('recording:start', (res) => console.log(res));
socket.emit('audio:chunk', { seq: 0, mime: 'audio/webm', data: base64 }, ack);
socket.emit('recording:pause', ack);
socket.emit('recording:resume', ack);
socket.emit('recording:stop', ack);   // ack = queued, not finished
socket.emit('meeting:leave', ack);

socket.on('meeting:status', ({ meetingId, status }) => { /* idle|recording|paused|processing|completed|failed */ });
socket.on('transcription:partial', (line) => { /* {id, speaker, timestamp, text} */ });
socket.on('transcription:final', ({ lines, provider }) => { /* durable, saved */ });
socket.on('speaker:detected', ({ speaker, confidence }) => {});
socket.on('processing:started', ({ meetingId }) => {});
socket.on('processing:completed', ({ meetingId }) => {});
socket.on('processing:failed', ({ meetingId, reason, code, audioSaved }) => {});
socket.on('summary:started', ({ meetingId }) => {});
socket.on('summary:completed', ({ summary, keyPoints, decisions, actionItems }) => {});
socket.on('summary:failed', ({ meetingId, reason, code }) => {});
```

Rules:
- Handshake **bina token ke reject** hota hai (`connect_error`).
- `meeting:join` par **ownership check** - doosre ka meeting id -> `not_found`.
- Har emit **ack** karta hai: `{ok:true,data}` ya `{ok:false,error:{code,message}}`.
- State machine: `idle -> recording -> paused -> recording -> processing -> completed`
  (illegal transition -> `invalid_state`).
- Audio limits: mime allowlist, 512KB/chunk, 120 chunks/10s, 25MB/session.
- `recording:stop` ka ack **`{state:'processing', queued:true, jobId, audioSaved}`**
  hai. Final transcript `transcription:final` se aata hai, completion
  `processing:completed` se, failure (final retry ke baad) `processing:failed`
  se. Isse stop request provider ki speed par block nahi hoti.

Error codes: `unauthorized, bad_request, not_found, invalid_state, rate_limited,
invalid_audio_type, audio_too_large, session_too_large, internal_error`.

---

## 6. Background processing (Phase 4)

```
recording:stop
  -> assemble audio -> save to storage (audio/<meeting>-<ts>.<ext>)
  -> meeting.status = 'processing' + recordingSessionId + lastAudioKey
  -> enqueue transcribe job (deterministic job id = meeting + session)
worker
  -> read audio -> STT provider -> transcript lines
  -> applyTranscription() (idempotent: transcriptSessionId guard)
  -> publish transcription:final + meeting:status(completed) + processing:completed
  -> enqueue summarize job (only when transcript has lines)
  -> delete audio unless KEEP_AUDIO=true
on failure
  -> retry with exponential backoff (QUEUE_ATTEMPTS)
  -> final attempt: processing:failed {audioSaved:true}; audio kept for retry
```

- `QUEUE_DRIVER=inline` (dev/test): same retry/idempotency semantics, no Redis.
- `QUEUE_DRIVER=bullmq` (prod): real Redis queue; `npm run worker` optional.
- `POST /meetings/:id/transcription/retry` stored audio se dobara chalata hai.
- Duplicate enqueue (double click, retry, worker restart) no-op hai.

---

## 7. Test result

```
Test Suites: 10 passed, 10 total
Tests:      119 passed, 119 total
Time:       ~25s
```

| File                        | Tests | Covers                                              |
|-----------------------------|-------|-----------------------------------------------------|
| `auth.test.js`              | 12    | register/login/token guard, anti-enumeration         |
| `meetings.test.js`          | 20    | CRUD, pagination, sort, filter, action items         |
| `ownership.test.js`         | 8     | cross-account isolation                              |
| `socket.test.js`            | 18    | socket auth, ownership, state machine, audio, stop   |
| `transcription.test.js`     | 24    | provider factory, stub, OpenAI request/errors, retry |
| `queue.test.js`             | 5     | async run, duplicate ids, retries, final failure     |
| `summary.test.js`           | 13    | factory, stub extraction, schema, OpenAI, e2e, force |
| `search-export.test.js`     | 10    | search scoping/paging, md/txt/json, storage adapter  |
| `security.test.js`          | 8     | helmet, CORS, request id, body cap, injection, auth  |
| `rate-limit.test.js`        | 1     | 429 envelope after the configured auth limit         |

No Docker, Redis, network or API key is needed: `tests/setup.js` forces
`QUEUE_DRIVER=inline`, `AI_PROVIDER=stub`, `STORAGE_DRIVER=local`.

---

## 8. Folder structure (short version)

```
src/
  server.js        entry point + graceful shutdown (queue/realtime/db)
  worker.js        standalone BullMQ worker (npm run worker)
  app.js           createApp() - Express app, DB-free (tests import it)
  config/          env.js (validated config), db.js (mongoose lifecycle)
  models/          User, Meeting (+ indexes, toJSON transform)
  repositories/    MongoDB queries ONLY, always owner-scoped
  services/        business rules (ownership, whitelist, auth)
    queue/         driver factory: inlineDriver | bullmqDriver + processors
    processing/    recordingPipeline (transcribe) + summaryPipeline (AI)
    transcription/ STT providers (stub | openai) + segment mapping
    ai/            summary providers (stub | openai) + output schema
    storage/       audio storage: localDriver | s3Driver | cloudinaryDriver + factory
    realtime.js    EventEmitter + optional Redis pub/sub fan-out
  controllers/     HTTP adapters (req -> service -> res)
  routes/          URL mapping + validation chains
  middlewares/      protect (JWT), validate, errors, rate limit, CORS,
                    requestId, requestLogger
  validators/       express-validator chains
  socket/           Socket.IO: auth, events, audio validation,
                    transcriber (live preview), rooms + state machine
  utils/            errors, asyncHandler, logger, metrics,
                    audioStore (storage-backed audio lifecycle)
scripts/           smoke-socket.js, load-test.js, query-plans.js
tests/             Jest + Supertest + socket.io-client, in-memory MongoDB
```

---

## 9. Troubleshooting

- **`ECONNREFUSED 127.0.0.1:27017`** - MongoDB chal nahi raha:
  `docker compose up -d` (ya Docker Desktop start karo).
- **`[queue] Cannot reach Redis ...`** - `QUEUE_DRIVER=bullmq` hai par Redis
  nahi chal raha: `docker compose up -d` ya `QUEUE_DRIVER=inline` set karo.
- **`Standalone worker requires QUEUE_DRIVER=bullmq`** - `npm run worker`
  inline queue ke saath kaam nahi karta (jobs process-local hote hain).
- **429 on `/auth`** - auth rate limit (10 failed requests/15 min). `.env` mein
  `AUTH_RATE_LIMIT_MAX` badlo, test mein yeh already off hota hai.
- **Google sign-in unavailable** - configure the same `GOOGLE_CLIENT_ID` in
  `Backend/.env` and `VITE_GOOGLE_CLIENT_ID` in `Frontend/.env`; add the local
  frontend origin to the OAuth client’s authorized JavaScript origins.
- **`JWT_SECRET is not set` warning** - development only; production mein app
  boot hi nahi hogi bina secret ke.
- **401 har jagah** - token expire ho gaya ya `Authorization: Bearer <token>`
  header missing hai.
- **Summary 409** - summary already exists; `{ "force": true }` bhejo.

---

## 10. Phases

| Phase | Kaam                                             | Status |
|-------|--------------------------------------------------|--------|
| 1     | Setup, MongoDB, auth, meeting CRUD                | done   |
| 2     | Socket.IO + real-time audio streaming             | done   |
| 3     | Speech-to-text + transcript storage              | done   |
| 4     | Redis + BullMQ background processing             | done   |
| 5     | AI summaries, decisions, action items            | done   |
| 6     | Search, exports, security hardening, monitoring  | done   |
