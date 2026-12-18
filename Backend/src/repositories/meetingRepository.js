/**
 * Meeting repository - the ONLY file that talks to the `meetings` collection.
 *
 * OWNERSHIP IS ENFORCED HERE, not in controllers:
 * every read/update/delete carries `{ owner }` in the filter, so it is
 * physically impossible for a query to touch another user's document. A miss
 * (wrong id, foreign meeting, deleted meeting) returns `null` and the service
 * converts that into a 404 - deliberately indistinguishable, so meeting IDs
 * cannot be enumerated across accounts.
 */
const mongoose = require('mongoose');
const Meeting = require('../models/Meeting');

/** Sort presets accepted by the list endpoint. */
const SORTS = {
  newest: { date: -1, _id: -1 },
  oldest: { date: 1, _id: 1 },
};

/** Guard against CastErrors leaking 500s for malformed ObjectIds. */
const isValidId = (id) => mongoose.isValidObjectId(id);

/**
 * Flatten a lean() document to the wire shape (`id` string, no `_id`/`__v`).
 * `lean()` skips the schema's `toJSON` transform, so without this list and
 * search results would return `_id` only and break clients that address
 * meetings by `id` (including the frontend's normalizer).
 */
function toWire(doc) {
  const { _id, __v, ...rest } = doc;
  return { ...rest, id: String(_id) };
}

async function create(payload) {
  return Meeting.create(payload);
}

async function findById(ownerId, meetingId) {
  if (!isValidId(meetingId)) return null;
  return Meeting.findOne({ _id: meetingId, owner: ownerId });
}

/**
 * Paginated owner-scoped list.
 * @param {object}  filter    extra mongo filter (status, date range...)
 * @param {number}  page      1-based page number
 * @param {number}  limit     page size (already clamped by the validator)
 * @param {'newest'|'oldest'} sort
 * @returns {{ docs, total }} docs for the page + total matching count
 */
async function list(ownerId, { filter = {}, page = 1, limit = 10, sort = 'newest' } = {}) {
  const query = { owner: ownerId, ...filter };
  const sortSpec = SORTS[sort] || SORTS.newest;

  // lean() -> plain objects (no mongoose document overhead) for list views.
  // Promise.all so the count and the page run in parallel.
  const [docs, total] = await Promise.all([
    Meeting.find(query)
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Meeting.countDocuments(query),
  ]);

  return { docs: docs.map(toWire), total };
}

/**
 * Owner-scoped full-text search (Phase 6).
 *
 * Uses the existing `{title, summary, notes}` text index. If the index has not
 * finished building yet (a fresh database, e.g. tests), MongoDB answers with
 * error 27 / "text index required"; we fall back to a case-insensitive regex
 * so search is never a 500 on a cold start.
 */
async function search(ownerId, { query, page = 1, limit = 10 } = {}) {
  const textFilter = { owner: ownerId, $text: { $search: query } };

  try {
    const [docs, total] = await Promise.all([
      Meeting.find(textFilter, { score: { $meta: 'textScore' } })
        .sort({ score: { $meta: 'textScore' }, date: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Meeting.countDocuments(textFilter),
    ]);
    return { docs: docs.map(toWire), total, mode: 'text' };
  } catch (err) {
    const missingIndex = err?.code === 27 || /text index/i.test(err?.message || '');
    if (!missingIndex) throw err;

    const safe = String(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(safe, 'i');
    const fallbackFilter = {
      owner: ownerId,
      $or: [{ title: regex }, { summary: regex }, { notes: regex }],
    };

    const [docs, total] = await Promise.all([
      Meeting.find(fallbackFilter)
        .sort({ date: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Meeting.countDocuments(fallbackFilter),
    ]);
    return { docs: docs.map(toWire), total, mode: 'regex' };
  }
}

/** @param {import('mongoose').Document} doc already loaded + mutated by the service */
async function save(doc) {
  return doc.save();
}

async function remove(ownerId, meetingId) {
  if (!isValidId(meetingId)) return null;
  return Meeting.findOneAndDelete({ _id: meetingId, owner: ownerId });
}

module.exports = { create, findById, list, search, save, remove, SORTS, isValidId };
