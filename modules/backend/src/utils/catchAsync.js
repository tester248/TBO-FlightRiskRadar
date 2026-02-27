/**
 * catchAsync — Eliminates try/catch boilerplate in async route handlers.
 *
 * Wraps an async function and forwards any rejected promise to Express's
 * next(err) so the global error handler can process it.
 *
 * Usage:
 *   router.get('/route', catchAsync(async (req, res, next) => { … }));
 */
const catchAsync = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

module.exports = catchAsync;
