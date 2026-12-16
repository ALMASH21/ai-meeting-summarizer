/**
 * Shared JSON serialisation for every Mongoose model.
 *
 * The frontend (Frontend/src/types/index.ts) addresses everything by `id`
 * (string). MongoDB gives us `_id` (ObjectId), so every document is flattened
 * to `{ id: <hex string> }` and `_id`/`__v` are stripped - one consistent
 * wire format for clients and tests.
 *
 * Nested sub-schemas are created with `_id: false` + their own `id` field, so
 * they need no transformation (see meeting.model.js).
 */
function toJsonTransform(_doc, ret) {
  if (ret && ret._id !== undefined) {
    ret.id = String(ret._id);
    delete ret._id;
  }
  if (ret) delete ret.__v;
  return ret;
}

/** Standard schema options applied to every top-level model. */
const schemaOptions = {
  timestamps: true,
  toJSON: { virtuals: false, transform: toJsonTransform },
  toObject: { virtuals: false },
};

module.exports = { toJsonTransform, schemaOptions };
