const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

function resolveSslConfig() {
  if (process.env.DB_SSL_CA) {
    return { ca: process.env.DB_SSL_CA.replace(/\\n/g, "\n"), rejectUnauthorized: true };
  }
  const caPath = path.resolve(__dirname, "../../ca.pem");
  if (fs.existsSync(caPath)) {
    return { ca: fs.readFileSync(caPath, "utf8"), rejectUnauthorized: true };
  }
  if (String(process.env.DB_SSL || "").toLowerCase() === "true") {
    return { rejectUnauthorized: true };
  }
  return undefined;
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "defaultdb",
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 20,
  connectTimeout: 15000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  ssl: resolveSslConfig(),
});

pool.on("error", (err) => {
  console.error("MySQL pool error:", err.message);
});

module.exports = pool;
