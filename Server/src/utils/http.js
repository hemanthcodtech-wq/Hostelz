export function sendResponse(res, { statusCode = 200, message = 'Request completed successfully', data = {}, meta = {} } = {}) {
  return res.status(statusCode).json({
    success: statusCode < 400,
    message,
    data,
    meta,
  });
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
