export function notFoundHandler(req, res) {
  res.status(404).json({
    status: 404,
    message: `Route ${req.method} ${req.path} not found`,
    code: 'NOT_FOUND',
  });
}
