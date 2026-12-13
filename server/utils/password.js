export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

/**
 * bcrypt only uses the first 72 bytes, so validate bytes rather than
 * JavaScript string length to avoid silently truncated passwords.
 */
export const isPasswordByteLengthValid = (password) =>
  Buffer.byteLength(password, "utf8") <= PASSWORD_MAX_LENGTH;

/**
 * Baseline strength rule: at least one letter and one number. Length is
 * validated separately so the error message can be specific.
 */
export const hasRequiredPasswordCharacters = (password) =>
  /[A-Za-z]/.test(password) && /\d/.test(password);
