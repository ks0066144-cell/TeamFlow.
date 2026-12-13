/** Escapes regex metacharacters so search input is treated as literal text. */
const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default escapeRegex;
