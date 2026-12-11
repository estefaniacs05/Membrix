const router = require('express').Router();
const { authenticate, requireRole } = require('../../middleware/auth');

// Todas las rutas /api/admin requieren sesión de dueño/administrador
router.use(authenticate, requireRole('owner'));

router.use(require('./business.routes'));
router.use(require('./catalog.routes'));
router.use(require('./clients.routes'));
router.use(require('./agenda.routes'));

module.exports = router;
