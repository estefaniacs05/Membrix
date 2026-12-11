function notFound(req, res) {
  res.status(404).json({ ok: false, message: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Error interno del servidor';

  if (err.code === 'ER_DUP_ENTRY') { status = 409; message = 'El registro ya existe'; }
  if (err.code === 'ECONNREFUSED') { status = 503; message = 'No se pudo conectar a MySQL. ¿XAMPP está encendido?'; }
  if (err.code === 'LIMIT_FILE_SIZE') { status = 400; message = 'El archivo excede 2 MB'; }

  if (status >= 500) console.error('❌', err);
  res.status(status).json({
    ok: false,
    message: status >= 500 && process.env.NODE_ENV === 'production' ? 'Error interno del servidor' : message
  });
}

module.exports = { notFound, errorHandler };
