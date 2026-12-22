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
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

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

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
