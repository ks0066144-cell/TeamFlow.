/**
 * Shared schema options keep timestamps and JSON output consistent.
 * `versionKey: false` removes the internal __v field from every document.
 */
export const baseSchemaOptions = Object.freeze({
  timestamps: true,
  versionKey: false,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

/** Converts an ObjectId, string, or populated document to a string id. */
export const toIdString = (value) => {
  if (value === null || value === undefined) {
    return null;
  }

  const possibleId = value._id ?? value;
  return possibleId.toString();
};
