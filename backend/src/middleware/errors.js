export function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.name === 'MulterError') {
    const msg = error.code === 'LIMIT_FILE_SIZE'
      ? 'Uploaded file exceeds the maximum allowed size.'
      : error.message;
    return res.status(400).json({ success: false, message: msg });
  }
  if (error.name === 'CastError') return res.status(400).json({ success: false, message: 'Invalid resource identifier' });
  if (error.code === 11000) return res.status(409).json({ success: false, message: 'A record with that value already exists' });
  if (!error.status) console.error(error);
  res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'Internal server error' });
}
