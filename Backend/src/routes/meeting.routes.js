/**
 * Meeting routes.
 *
 * `protect` runs first on every route: by the time a controller executes,
 * `req.user` exists and `req.params.id` can only ever resolve to that user's
 * document (enforced again inside the repository filter - defence in depth).
 *
 *   GET    /meetings                       list (page, limit, sort, status)
 *   GET    /meetings/search?q=...          full-text search (Phase 6)
 *   GET    /meetings/:id                   single meeting
 *   GET    /meetings/:id/export?format=    md | txt | json (Phase 6)
 *   POST   /meetings                       create
 *   PATCH  /meetings/:id                   partial update (title, notes, ...)
 *   DELETE /meetings/:id                   delete
 *   POST   /meetings/:id/summary           AI summary, queued (Phase 5)
 *   POST   /meetings/:id/transcription/retry  re-run stored audio (Phase 4)
 *   POST   /meetings/:id/action-items      add action item
 *   PATCH  /meetings/:id/action-items/:itemId   edit / toggle
 *   DELETE /meetings/:id/action-items/:itemId   remove
 *
 * IMPORTANT: `/search` is declared BEFORE `/:id`; otherwise Express would
 * treat "search" as a meeting id.
 */
const router = require('express').Router();
const meetingController = require('../controllers/meetingController');
const validate = require('../middlewares/validate');
const { protect } = require('../middlewares/auth');
const {
  idRules,
  listRules,
  searchRules,
  exportRules,
  summaryRules,
  retryTranscriptionRules,
  createRules,
  updateRules,
  createActionItemRules,
  updateActionItemRules,
  actionItemRules,
} = require('../validators/meeting.validators');

router.use(protect); // <- authentication boundary for this whole router

router
  .route('/')
  .get(listRules, validate, meetingController.list)
  .post(createRules, validate, meetingController.create);

// Static path BEFORE /:id so "search" is not parsed as an id.
router.get('/search', searchRules, validate, meetingController.search);

router
  .route('/:id')
  .get(idRules, validate, meetingController.get)
  .patch(updateRules, validate, meetingController.update)
  .delete(idRules, validate, meetingController.remove);

router.get('/:id/export', exportRules, validate, meetingController.exportMeeting);
router.post('/:id/summary', summaryRules, validate, meetingController.summarize);
router.post(
  '/:id/transcription/retry',
  retryTranscriptionRules,
  validate,
  meetingController.retryTranscription
);

router
  .route('/:id/action-items')
  .post(createActionItemRules, validate, meetingController.createActionItem);

router
  .route('/:id/action-items/:itemId')
  .patch(updateActionItemRules, validate, meetingController.updateActionItem)
  .delete(actionItemRules, validate, meetingController.deleteActionItem);

module.exports = router;
