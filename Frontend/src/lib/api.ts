import type {
  ActionItem,
  AuthUser,
  Meeting,
  MeetingStatus,
  Participant,
  TranscriptLine,
} from '../types'

/**
 * REST client for the Meetly AI backend (`Meetly AI/Backend`).
 *
 * Every request goes through `request()`, which unwraps the backend's
 * `{ success, data, meta? }` envelope and turns failures into an `ApiError`
 * carrying the backend's message, status, and stable error code.
 */
// Local dev talks to the local API directly; production defaults to a
// same-origin /api/v1 path (proxied by Frontend/vercel.json) so a missing
// VITE_API_BASE_URL can never accidentally send users to localhost.
const DEFAULT_API_BASE_URL = import.meta.env.DEV
  ? 'http://localhost:5000/api/v1'
  : '/api/v1'

/**
 * The backend mounts every REST route under /api/v1 (see Backend/src/app.js),
 * so a bare origin such as https://meetly-api.onrender.com must still resolve
 * to https://meetly-api.onrender.com/api/v1 rather than /auth/... -> 404.
 */
function resolveApiBaseUrl(raw: string | undefined): string {
  const base = (raw || DEFAULT_API_BASE_URL).replace(/\/+$/, '')
  return base.endsWith('/api/v1') ? base : `${base}/api/v1`
}

const BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL)

export class ApiError extends Error {
  status: number
  code: string
  details: unknown

  constructor(message: string, status = 0, code = 'request_failed', details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

let unauthorizedHandler: (() => void) | null = null

/** Registered by AuthProvider so an expired token drops the user back to the sign-in screen. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

export interface RegisterInput {
  name: string
  email: string
  password: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface GoogleLoginInput {
  credential: string
}

export interface PasswordResetInput {
  token: string
  password: string
}

export interface AuthSession {
  user: AuthUser
  token: string
}

export interface MeetingCreateInput {
  title: string
  date?: string
  duration?: number
  status?: MeetingStatus
  participants?: Participant[]
  summary?: string
  keyPoints?: string[]
  decisions?: string[]
  notes?: string
  transcript?: TranscriptLine[]
}

export interface MeetingUpdateInput {
  title?: string
  date?: string
  duration?: number
  status?: MeetingStatus
  participants?: Participant[]
  summary?: string
  keyPoints?: string[]
  decisions?: string[]
  notes?: string
  transcript?: TranscriptLine[]
}

export interface ActionItemCreateInput {
  task: string
  assignee?: string | null
  dueDate?: string | null
  completed?: boolean
}

export interface ActionItemUpdateInput {
  task?: string
  assignee?: string | null
  dueDate?: string | null
  completed?: boolean
}

export interface ListMeta {
  page: number
  limit: number
  sort: 'newest' | 'oldest'
  total: number
  totalPages: number
  hasMore: boolean
}

interface ApiEnvelope<T> {
  success: boolean
  data?: T
  meta?: Partial<ListMeta> & Record<string, unknown>
  error?: {
    message?: string
    code?: string
    details?: unknown
  }
}

interface RequestOptions {
  method?: string
  body?: unknown
  auth?: boolean
  signal?: AbortSignal
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<{
  data: T
  meta?: ApiEnvelope<T>['meta']
}> {
  const { method = 'GET', body, auth = true, signal } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      credentials: 'include',
    })
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      (error as { name?: string }).name === 'AbortError'
    ) {
      throw error
    }
    throw new ApiError(
      'Could not reach the Meetly backend. Check that it is running and that VITE_API_BASE_URL is correct.',
      0,
      'network_error',
    )
  }

  let payload: ApiEnvelope<T> | null = null
  const text = await response.text()
  if (text) {
    try {
      payload = JSON.parse(text) as ApiEnvelope<T>
    } catch {
      payload = null
    }
  }

  // A 401 on a request that carried a token means the session is no longer valid.
  // Login failures also return 401 but carry no token, so they stay on the form.
  if (response.status === 401 && auth) {
    unauthorizedHandler?.()
  }

  if (!response.ok || !payload || payload.success !== true) {
    const message =
      payload?.error?.message ||
      (response.status === 401 && auth
        ? 'Your session has expired. Please sign in again.'
        : `Request failed with status ${response.status}`)
    throw new ApiError(
      message,
      response.status,
      payload?.error?.code || 'request_failed',
      payload?.error?.details,
    )
  }

  return { data: payload.data as T, meta: payload.meta }
}

// --- Normalisation -----------------------------------------------------------
// The backend serialises Mongoose documents directly. Its nested `assignee`,
// `dueDate`, `email`, and `role` fields can be `null`, while the UI types use
// optional fields or empty strings. Normalising at the boundary keeps every
// page free of null checks.

type RawRecord = Record<string, unknown>

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : []
}

function asIsoOrEmpty(value: unknown): string {
  if (typeof value !== 'string' || !value) return ''
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString()
}

export function normalizeUser(raw: unknown): AuthUser {
  const user = (raw && typeof raw === 'object' ? raw : {}) as RawRecord
  return {
    id: asString(user.id),
    name: asString(user.name),
    email: asString(user.email),
    role: user.role === 'admin' ? 'admin' : 'user',
    avatar: typeof user.avatar === 'string' ? user.avatar : null,
    isActive: user.isActive !== false,
    createdAt: asString(user.createdAt),
    updatedAt: asString(user.updatedAt),
  }
}

function normalizeSession(raw: unknown): AuthSession {
  const payload = (raw && typeof raw === 'object' ? raw : {}) as RawRecord
  const token = typeof payload.token === 'string' ? payload.token : ''
  if (!token) {
    throw new ApiError('The backend returned an invalid auth response.', 500, 'invalid_response')
  }
  return { user: normalizeUser(payload.user), token }
}

function normalizeParticipant(raw: unknown): Participant | null {
  if (!raw || typeof raw !== 'object') return null
  const participant = raw as RawRecord
  if (typeof participant.id !== 'string' || typeof participant.name !== 'string') return null
  const normalized: Participant = { id: participant.id, name: participant.name }
  if (typeof participant.email === 'string' && participant.email) {
    normalized.email = participant.email
  }
  if (typeof participant.role === 'string' && participant.role) {
    normalized.role = participant.role
  }
  return normalized
}

function normalizeTranscriptLine(raw: unknown, index: number): TranscriptLine | null {
  if (!raw || typeof raw !== 'object') return null
  const line = raw as RawRecord
  if (typeof line.speaker !== 'string' || typeof line.text !== 'string') return null
  return {
    id: typeof line.id === 'string' ? line.id : `line_${index}`,
    speaker: line.speaker,
    timestamp:
      typeof line.timestamp === 'number' && Number.isFinite(line.timestamp) ? line.timestamp : 0,
    text: line.text,
  }
}

export function normalizeActionItem(raw: unknown): ActionItem | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as RawRecord
  if (typeof item.id !== 'string' || typeof item.task !== 'string') return null
  const normalized: ActionItem = {
    id: item.id,
    task: item.task,
    assignee: typeof item.assignee === 'string' ? item.assignee : '',
    dueDate: asIsoOrEmpty(item.dueDate),
    completed: Boolean(item.completed),
  }
  if (item.source === 'manual' || item.source === 'ai') {
    normalized.source = item.source
  }
  return normalized
}

export function normalizeMeeting(raw: unknown): Meeting {
  const meeting = (raw && typeof raw === 'object' ? raw : {}) as RawRecord
  const summaryStatus =
    meeting.summaryStatus === 'pending' ||
    meeting.summaryStatus === 'completed' ||
    meeting.summaryStatus === 'failed'
      ? meeting.summaryStatus
      : null

  return {
    id: asString(meeting.id) || asString(meeting._id),
    title: asString(meeting.title),
    date: asIsoOrEmpty(meeting.date),
    duration: typeof meeting.duration === 'number' && Number.isFinite(meeting.duration)
      ? meeting.duration
      : 0,
    status: meeting.status === 'processing' ? 'processing' : 'completed',
    participants: Array.isArray(meeting.participants)
      ? meeting.participants
          .map(normalizeParticipant)
          .filter((participant): participant is Participant => participant !== null)
      : [],
    summary: asString(meeting.summary),
    keyPoints: asStringArray(meeting.keyPoints),
    decisions: asStringArray(meeting.decisions),
    actionItems: Array.isArray(meeting.actionItems)
      ? meeting.actionItems
          .map(normalizeActionItem)
          .filter((item): item is ActionItem => item !== null)
      : [],
    notes: asString(meeting.notes),
    transcript: Array.isArray(meeting.transcript)
      ? meeting.transcript
          .map(normalizeTranscriptLine)
          .filter((line): line is TranscriptLine => line !== null)
      : [],
    summaryStatus,
    summaryProvider: typeof meeting.summaryProvider === 'string' ? meeting.summaryProvider : null,
    summaryGeneratedAt: asIsoOrEmpty(meeting.summaryGeneratedAt) || null,
  }
}

function requireActionItem(raw: unknown): ActionItem {
  const item = normalizeActionItem(raw)
  if (!item) {
    throw new ApiError('The backend returned an invalid action item.', 500, 'invalid_response')
  }
  return item
}

// --- Endpoints ---------------------------------------------------------------

export const authApi = {
  async register(input: RegisterInput): Promise<AuthSession> {
    const { data } = await request<unknown>('/auth/register', {
      method: 'POST',
      body: input,
      auth: false,
    })
    return normalizeSession(data)
  },

  async login(input: LoginInput): Promise<AuthSession> {
    const { data } = await request<unknown>('/auth/login', {
      method: 'POST',
      body: input,
      auth: false,
    })
    return normalizeSession(data)
  },

  async loginWithGoogle(input: GoogleLoginInput): Promise<AuthSession> {
    const { data } = await request<unknown>('/auth/google', {
      method: 'POST',
      body: input,
      auth: false,
    })
    return normalizeSession(data)
  },

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    const { data } = await request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      auth: false,
    })
    return data
  },

  async resetPassword(input: PasswordResetInput): Promise<{ message: string }> {
    const { data } = await request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: input,
      auth: false,
    })
    return data
  },

  async me(): Promise<AuthUser> {
    const { data } = await request<{ user?: unknown }>('/auth/me')
    return normalizeUser(data?.user)
  },

  async logout(): Promise<void> {
    await request<unknown>('/auth/logout', { method: 'POST' })
  },
}

export const meetingsApi = {
  async list(
    params: {
      page?: number
      limit?: number
      sort?: 'newest' | 'oldest'
      status?: MeetingStatus
    } = {},
  ): Promise<{ meetings: Meeting[]; meta: ListMeta }> {
    const search = new URLSearchParams()
    if (params.page !== undefined) search.set('page', String(params.page))
    if (params.limit !== undefined) search.set('limit', String(params.limit))
    if (params.sort) search.set('sort', params.sort)
    if (params.status) search.set('status', params.status)
    const query = search.toString()

    const { data, meta } = await request<unknown[]>(`/meetings${query ? `?${query}` : ''}`)
    const rawList = Array.isArray(data) ? data : []
    const meetings = rawList.map(normalizeMeeting)

    const page = typeof meta?.page === 'number' ? meta.page : (params.page ?? 1)
    const limit = typeof meta?.limit === 'number' ? meta.limit : (params.limit ?? 10)
    const total = typeof meta?.total === 'number' ? meta.total : meetings.length
    const totalPages =
      typeof meta?.totalPages === 'number'
        ? meta.totalPages
        : Math.max(Math.ceil(total / Math.max(limit, 1)), 1)
    const hasMore =
      typeof meta?.hasMore === 'boolean' ? meta.hasMore : page * limit < total

    return {
      meetings,
      meta: {
        page,
        limit,
        sort: meta?.sort === 'oldest' ? 'oldest' : 'newest',
        total,
        totalPages,
        hasMore,
      },
    }
  },

  async get(id: string): Promise<Meeting> {
    const { data } = await request<unknown>(`/meetings/${encodeURIComponent(id)}`)
    return normalizeMeeting(data)
  },

  async create(input: MeetingCreateInput): Promise<Meeting> {
    const { data } = await request<unknown>('/meetings', { method: 'POST', body: input })
    return normalizeMeeting(data)
  },

  async update(id: string, patch: MeetingUpdateInput): Promise<Meeting> {
    const { data } = await request<unknown>(`/meetings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: patch,
    })
    return normalizeMeeting(data)
  },

  async remove(id: string): Promise<void> {
    await request<unknown>(`/meetings/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },

  async regenerateSummary(id: string): Promise<{ queued: boolean }> {
    const { data } = await request<{ queued?: boolean }>(
      `/meetings/${encodeURIComponent(id)}/summary`,
      { method: 'POST', body: { force: true } },
    )
    return { queued: data?.queued !== false }
  },

  async addActionItem(meetingId: string, input: ActionItemCreateInput): Promise<ActionItem> {
    const { data } = await request<unknown>(
      `/meetings/${encodeURIComponent(meetingId)}/action-items`,
      { method: 'POST', body: input },
    )
    return requireActionItem(data)
  },

  async updateActionItem(
    meetingId: string,
    itemId: string,
    patch: ActionItemUpdateInput,
  ): Promise<ActionItem> {
    const { data } = await request<unknown>(
      `/meetings/${encodeURIComponent(meetingId)}/action-items/${encodeURIComponent(itemId)}`,
      { method: 'PATCH', body: patch },
    )
    return requireActionItem(data)
  },

  async deleteActionItem(meetingId: string, itemId: string): Promise<void> {
    await request<unknown>(
      `/meetings/${encodeURIComponent(meetingId)}/action-items/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
    )
  },
}
