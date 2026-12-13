/**
 * Wraps async route handlers so rejected promises reach Express's error
 * middleware. Express 5 already forwards rejections, but keeping this helper
 * makes the intention explicit and keeps controllers consistent.
 */
const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

export default asyncHandler;
