/**
 *  ███ MEMBRIX API ███
 *  SaaS Multi-Tenant de membresías, agenda y notificaciones.
 *  Node.js + Express + MySQL (XAMPP) + Socket.IO
 */
require('dotenv').config();
const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { ping } = require('./config/db');
const { initRealtime } = require('./services/realtime');
const { initPush } = require('./services/push');
const { startScheduler } = require('./jobs/scheduler');
const { notFound, errorHandler } = require('./middleware/errors');

if (!process.env.JWT_SECRET) {
  console.error('❌ Falta JWT_SECRET en el archivo .env (copia .env.example a .env)');
  process.exit(1);
}

const app = express();
const origins = (process.env.CORS_ORIGINS || '*').split(',').map((s) => s.trim());
const corsOrigin = origins.includes('*') ? '*' : origins;

/* ------------------------- Seguridad ------------------------- */
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 100, message: { ok: false, message: 'Demasiados intentos, espera unos minutos' } }));
app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 600 }));

/* ------------------------- Rutas ------------------------- */
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), { maxAge: '7d' }));

app.get('/api/health', async (_req, res) => {
  let db = 'ok';
  try { await ping(); } catch { db = 'error'; }
  res.json({ ok: true, service: 'Membrix API', version: '1.0.0', db, time: new Date().toISOString() });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/public', require('./routes/public.routes'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/client', require('./routes/client.routes'));

app.use(notFound);
app.use(errorHandler);

/* ------------------------- Arranque ------------------------- */
const server = http.createServer(app);
initRealtime(server, corsOrigin);
initPush();

const PORT = Number(process.env.PORT || 3000);
server.listen(PORT, '0.0.0.0', async () => {
  console.log(`\n🚀 Membrix API escuchando en http://localhost:${PORT}/api`);
  try {
    await ping();
    console.log(`🗄️  Conectado a MySQL (${process.env.DB_NAME})`);
    startScheduler();
  } catch (e) {
    console.error('❌ No se pudo conectar a MySQL. Enciende MySQL en XAMPP e importa database/membrix.sql');
    console.error('   Detalle:', e.message);
  }
});
