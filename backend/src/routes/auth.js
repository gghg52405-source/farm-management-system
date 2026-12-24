const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../config/db');
const {
  signToken,
  verifyToken,
  requireAdmin,
  recordAuditLog,
  getAuditLogs,
} = require('../middleware/adminAuth');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, originalHex] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

router.post('/register', async (req, res, next) => {
  try {
    const { full_name, contact, username, password } = req.body || {};
    const cleanContact = String(contact || '').trim().toLowerCase();
    const cleanName = String(full_name || '').trim();
    const cleanUser =
      String(username || '').trim() ||
      (cleanContact ? cleanContact.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '_') : '');

    if (!cleanName || !cleanContact || !password || String(password).length < 6) {
      return res.status(400).json({
        error: 'សូមបញ្ចូលឈ្មោះពេញ លេខទូរស័ព្ទ ឬ Email និងពាក្យសម្ងាត់យ៉ាងតិច ៦ តួអក្សរ។',
      });
    }

    const [existing] = await pool.query(
      'SELECT id FROM admin_users WHERE contact = ? OR username = ? LIMIT 1',
      [cleanContact, cleanUser]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'លេខទូរស័ព្ទ ឬ Email នេះមានគណនីរួចហើយ។' });
    }

    const passwordHash = hashPassword(String(password));
    const [result] = await pool.query(
      'INSERT INTO admin_users (username, full_name, contact, password_hash) VALUES (?, ?, ?, ?)',
      [cleanUser, cleanName, cleanContact, passwordHash]
    );

    await recordAuditLog({
      admin_id: result.insertId,
      actor_name: cleanName,
      actor: cleanContact,
      action: 'ADMIN_REGISTERED',
      resource: 'auth',
      ip: req.ip,
    });

    res.status(201).json({
      id: result.insertId,
      username: cleanUser,
      full_name: cleanName,
      contact: cleanContact,
      message: 'បានចុះឈ្មោះចូលប្រើដោយជោគជ័យ។ ឥឡូវអ្នកអាចចូលប្រើបាន។',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { identifier, username, password } = req.body || {};
    const rawId = String(identifier || username || '').trim();
    const cleanId = rawId.toLowerCase();

    const [rows] = await pool.query(
      'SELECT id, username, full_name, contact, password_hash FROM admin_users WHERE LOWER(contact) = ? OR LOWER(username) = ? LIMIT 1',
      [cleanId, cleanId]
    );
    const user = rows[0];

    if (!user || !verifyPassword(String(password || ''), user.password_hash)) {
      await recordAuditLog({
        admin_id: user?.id || null,
        actor_name: user?.full_name || 'មិនស្គាល់',
        actor: cleanId || 'unknown',
        action: 'LOGIN_FAILED',
        resource: 'auth',
        ip: req.ip,
      });
      return res.status(401).json({
        error: 'លេខទូរស័ព្ទ/Email ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។',
      });
    }

    const exp = Date.now() + 1000 * 60 * 60 * 8;
    const token = signToken({
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: 'admin',
      exp,
    });

    await recordAuditLog({
      admin_id: user.id,
      actor_name: user.full_name,
      actor: user.contact || user.username,
      action: 'LOGIN_SUCCESS',
      resource: 'auth',
      ip: req.ip,
    });

    res.json({
      token,
      username: user.username,
      full_name: user.full_name,
      contact: user.contact,
      role: 'admin',
      expiresAt: exp,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const session = verifyToken(token);
  if (session) {
    await recordAuditLog({
      admin_id: session.id || null,
      actor_name: session.full_name || session.username,
      actor: session.username,
      action: 'LOGOUT',
      resource: 'auth',
      ip: req.ip,
    });
  }
  res.json({ ok: true });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({
    authenticated: true,
    id: req.admin.id,
    username: req.admin.username,
    full_name: req.admin.full_name,
    role: req.admin.role,
  });
});

router.get('/logs', requireAdmin, async (req, res) => {
  try {
    const logs = await getAuditLogs(req.admin.id, 200);
    res.json(Array.isArray(logs) ? logs : []);
  } catch (err) {
    console.error("GET /api/auth/logs fallback:", err && err.message ? err.message : err);
    res.json([]);
  }
});

module.exports = router;
