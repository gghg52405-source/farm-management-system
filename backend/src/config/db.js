const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');

function getSslConfig() {
  if (process.env.DB_CA_BASE64 && process.env.DB_CA_BASE64.trim()) {
    return {
      ca: Buffer.from(process.env.DB_CA_BASE64.trim(), 'base64'),
      rejectUnauthorized: true,
    };
  }

  const certPath = path.resolve(__dirname, '../../certs/ca.pem');
  if (fs.existsSync(certPath)) {
    const ca = fs.readFileSync(certPath, 'utf8').trim();
    return {
      ca,
      rejectUnauthorized: true,
    };
  }

  return {
    rejectUnauthorized: true,
  };
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'farm-mysql-farm-management-dd.k.aivencloud.com',
  port: Number(process.env.DB_PORT || 24512),
  user: process.env.DB_USER || 'avnadmin',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'defaultdb',
  waitForConnections: true,
  connectionLimit: 10,
  ssl: getSslConfig(),
});

module.exports = pool;
