import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { smtpStatus, verifySmtpConnection } from '../utils/mailer.js';

const router = Router();

/**
 * GET /api/mail/health (admin)
 * Memeriksa konfigurasi SMTP dan melakukan verify() ke server email.
 * Respons tidak pernah memuat password/App Password.
 */
router.get('/health', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const status = smtpStatus();
  if (!status.configured) {
    return res.json({
      ...status,
      verified: false,
      message: status.mode === 'dev-log'
        ? 'SMTP belum dikonfigurasi. Mode dev-log aktif untuk pengembangan lokal.'
        : 'SMTP belum dikonfigurasi. Isi MAIL_HOST, MAIL_USER, dan MAIL_PASS di backend/.env.',
    });
  }

  try {
    const result = await verifySmtpConnection();
    return res.json({ ...status, verified: result.verified, message: result.message });
  } catch (error) {
    return res.status(502).json({ ...status, verified: false, message: error.message });
  }
}));

export default router;
