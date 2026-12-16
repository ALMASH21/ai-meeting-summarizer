/**
 * Meeting request validation chains.
 *
 * Two design notes:
 *   - `updateRules` allows EVERY field to be absent but rejects an empty body,
 *     because "PATCH with nothing to do" is a client bug worth surfacing.
 *   - `owner` is intentionally absent from every chain: the owner always comes
 *     from the authenticated user (req.user), never from the request body, so
 *     a client cannot create or retarget a meeting for someone else.
 */
const { body, param, query } = require('express-validator');

const ISO_DATE = { options: true, strict: true }; // requires full ISO 8601

const idRules = [
  param('id').isMongoId().withMessage('Invalid meeting id'),
];

/** Fields a client is allowed to write on a meeting. */
const meetingFields = [
  body('title')
    .optional()
    .trim()
    .notEmpty().withMessage('Title cannot be empty')
    .isLength({ max: 200 }).withMessage('Title cannot exceed 200 characters'),
  body('date')
    .optional()
    .isISO8601(ISO_DATE).withMessage('date must be an ISO 8601 string'),
  body('duration')
    .optional()
    .isInt({ min: 0 }).withMessage('duration must be a non-negative integer (seconds)'),
  body('status')
    .optional()
    .isIn(['completed', 'processing']).withMessage('status must be completed or processing'),
  body('notes')
    .optional()
    .isString().withMessage('notes must be a string')
    .isLength({ max: 20_000 }).withMessage('notes cannot exceed 20000 characters'),
  body('summary')
    .optional()
    .isString().withMessage('summary must be a string')
    .isLength({ max: 50_000 }).withMessage('summary cannot exceed 50000 characters'),
  body('keyPoints')
    .optional()
    .isArray().withMessage('keyPoints must be an array')
    .custom((v) => v.every((p) => typeof p === 'string')).withMessage('keyPoints must be strings'),
  body('decisions')
    .optional()
    .isArray().withMessage('decisions must be an array')
    .custom((v) => v.every((d) => typeof d === 'string')).withMessage('decisions must be strings'),
  body('participants')
    .optional()
    .isArray().withMessage('participants must be an array')
    .custom((v) => v.every((p) => p && typeof p.name === 'string' && p.name.trim()))
    .withMessage('every participant needs a name'),
  body('transcript')
    .optional()
    .isArray().withMessage('transcript must be an array'),
];

const createRules = [
  body('title')
    .trim()
    .notEmpty().withMessage('Title is required')
    .isLength({ max: 200 }).withMessage('Title cannot exceed 200 characters'),
  ...meetingFields,
  body().custom((body) => {
    if (body === undefined || body === null || typeof body !== 'object') {
      throw new Error('Request body must be a JSON object');
    }
    return true;
  }),
];

const updateRules = [
  ...idRules,
  ...meetingFields,
  // Reject pointless PATCHes instead of silently returning 200.
  body().custom((body) => {
    if (!body || typeof body !== 'object' || Object.keys(body).length === 0) {
      throw new Error('Provide at least one field to update');
    }
    return true;
  }),
];

const listRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be 1-100'),
  query('sort').optional().isIn(['newest', 'oldest']).withMessage('sort must be newest or oldest'),
  query('status').optional().isIn(['completed', 'processing']).withMessage('invalid status'),
];

/** Phase 6: full-text search. */
const searchRules = [
  query('q').trim().notEmpty().withMessage('q is required')
    .isLength({ max: 200 }).withMessage('q cannot exceed 200 characters'),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be 1-100'),
];

/** Phase 6: export one meeting. */
const exportRules = [
  ...idRules,
  query('format').optional().isIn(['md', 'txt', 'json']).withMessage('format must be md, txt or json'),
];

/** Phase 5: generate (or regenerate) an AI summary. */
const summaryRules = [
  ...idRules,
  body('force').optional().isBoolean().withMessage('force must be a boolean'),
];

/** Phase 4: re-run a failed transcription from the stored audio. */
const retryTranscriptionRules = [...idRules];

const actionItemRules = [
  ...idRules,
  param('itemId').notEmpty().withMessage('Invalid action item id'),
];

const createActionItemRules = [
  ...idRules,
  body('task').trim().notEmpty().withMessage('Task is required')
    .isLength({ max: 500 }).withMessage('Task cannot exceed 500 characters'),
  body('assignee').optional({ nullable: true }).trim()
    .isLength({ max: 120 }).withMessage('Assignee cannot exceed 120 characters'),
  body('dueDate').optional({ nullable: true })
    .isISO8601(ISO_DATE).withMessage('dueDate must be an ISO 8601 string'),
  body('completed').optional().isBoolean().withMessage('completed must be a boolean'),
];

const updateActionItemRules = [
  ...actionItemRules,
  body('task').optional().trim().notEmpty().withMessage('Task cannot be empty')
    .isLength({ max: 500 }).withMessage('Task cannot exceed 500 characters'),
  body('assignee').optional({ nullable: true }).trim()
    .isLength({ max: 120 }).withMessage('Assignee cannot exceed 120 characters'),
  body('dueDate').optional({ nullable: true, checkNull: false })
    .custom((v) => v === null || !Number.isNaN(Date.parse(v)))
    .withMessage('dueDate must be an ISO 8601 string or null'),
  body('completed').optional().isBoolean().withMessage('completed must be a boolean'),
  body().custom((body) => {
    if (!body || typeof body !== 'object' || Object.keys(body).length === 0) {
      throw new Error('Provide at least one field to update');
    }
    return true;
  }),
];

module.exports = {
  idRules,
  createRules,
  updateRules,
  listRules,
  searchRules,
  exportRules,
  summaryRules,
  retryTranscriptionRules,
  createActionItemRules,
  updateActionItemRules,
  actionItemRules,
};
