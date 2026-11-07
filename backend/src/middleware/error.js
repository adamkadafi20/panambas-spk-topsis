export function notFound(req, res) {
  res.status(404).json({ message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.` });
}

export function errorHandler(error, req, res, next) {
  console.error('[API ERROR]', error.message);
  if (res.headersSent) return next(error);
  const status = error.status || 500;
  res.status(status).json({
    message: status === 500 ? 'Terjadi kesalahan pada server.' : error.message,
  });
}
