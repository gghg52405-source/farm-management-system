const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const farmsRouter = require('./routes/farms');
const plotsRouter = require('./routes/plots');
const cropsRouter = require('./routes/crops');
const inputsRouter = require('./routes/inputs');
const activitiesRouter = require('./routes/activities');

const app = express();
const { verifyToken, requireAdmin, recordAuditLog } = require("./middleware/adminAuth");
const authRoutes = require("./routes/auth");
const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:5173,http://100.104.66.48:5173,https://farm-management-system-r4m1.onrender.com")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api", (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  req.currentAdmin = verifyToken(token) || null;
  next();
});
app.use("/api", (req, res, next) => {
  if (["POST", "PUT", "DELETE"].includes(req.method) && !req.path.startsWith("/auth")) {
    return requireAdmin(req, res, () => {
      res.on("finish", () => {
        if (res.statusCode < 400) {
          recordAuditLog({ admin_id: req.admin.id, actor_name: req.admin.full_name || req.admin.username, actor: req.admin.username, action: req.method, resource: req.path, ip: req.ip });
        }
      });
      next();
    });
  }
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.use('/api/farms', farmsRouter);
app.use('/api/plots', plotsRouter);
app.use('/api/crops', cropsRouter);
app.use('/api/inputs', inputsRouter);
app.use('/api/activities', activitiesRouter);
const distCandidates = [
	  path.resolve(__dirname, '../../frontend/dist'),
	  path.resolve(__dirname, '../../../frontend/dist'),
];
const distDir =
	  distCandidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) ||
	  distCandidates[0];
app.use(express.static(distDir));
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.use((err, req, res, next) => {
  if (err && err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "Not allowed by CORS" });
  }
  return next(err);
});


app.use((err, req, res, next) => {
  console.error("API_ERROR", {
    method: req.method,
    url: req.originalUrl,
    code: err.code,
    message: err.message,
  });
  res.status(err.status || 500).json({
    error: err.message || "Internal Server Error",
    code: err.code || undefined,
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
