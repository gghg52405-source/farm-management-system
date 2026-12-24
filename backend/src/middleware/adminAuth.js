const crypto = require('crypto');
const pool = require('../config/db');

const SECRET = process.env.ADMIN_TOKEN_SECRET || 'farm_admin_secret_change_this_2026';

function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (!data.exp || Date.now() > data.exp) return null;
  return data;
}

async function recordAuditLog(entry) {
  try {
    await pool.query(
      `INSERT INTO admin_audit_logs (admin_id, actor_name, actor, action, resource, ip)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        entry.admin_id || null,
        entry.actor_name || entry.actor || 'Admin',
        entry.actor || 'unknown',
        entry.action || 'UNKNOWN',
        entry.resource || '-',
        entry.ip || null,
      ]
    );
  } catch (err) {
    console.error('Audit log insert failed:', err.message);
  }
}

async function getAuditLogs(adminId, limit = 200) {
  if (!adminId) return [];
  const safeLimit = Math.min(Math.max(Number(limit) || 200, 1), 500);
  try {
    const [rows] = await pool.query(
      `SELECT id, created_at AS timestamp, actor_name, actor, action, resource, ip
       FROM admin_audit_logs
       WHERE admin_id = ?
       ORDER BY id DESC
       LIMIT ?`,
      [Number(adminId), safeLimit]
    );
    return rows;
  } catch (err) {
    if (err && (err.code === "ER_BAD_FIELD_ERROR" || err.code === "ER_NO_SUCH_TABLE")) {
      try {
        const [rows] = await pool.query(
          `SELECT id, created_at AS timestamp, actor_name, actor, action, resource, ip
           FROM admin_audit_logs
           ORDER BY id DESC
           LIMIT ?`,
          [safeLimit]
        );
        return rows;
      } catch (_) {
        return [];
      }
    }
    console.error("Audit log fetch failed:", err.message);
    return [];
  }
}

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const session = verifyToken(token);
  if (!session || session.role !== 'admin' || !session.id) {
    return res.status(401).json({ error: 'ត្រូវការចូលប្រព័ន្ធជា Admin ជាមុនសិន។' });
  }
  req.admin = session;
  next();
}

module.exports = {
  signToken,
  verifyToken,
  requireAdmin,
  recordAuditLog,
  getAuditLogs,
};
