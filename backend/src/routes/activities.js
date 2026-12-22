const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT a.*, p.name AS plot_name, c.name AS crop_name
      FROM activities a
      JOIN plots p ON a.plot_id = p.id
      LEFT JOIN crops c ON a.crop_id = c.id
      ORDER BY a.activity_date DESC, a.id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { plot_id, crop_id, activity_type, activity_date, notes, inputs } = req.body;
  if (!plot_id || !activity_type || !activity_date) {
    return res.status(400).json({ error: 'plot_id, activity_type, and activity_date are required' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      'INSERT INTO activities (plot_id, crop_id, activity_type, activity_date, notes) VALUES (?, ?, ?, ?, ?)',
      [plot_id, crop_id || null, activity_type, activity_date, notes || null]
    );
    const activityId = result.insertId;

    if (Array.isArray(inputs) && inputs.length > 0) {
      for (const item of inputs) {
        await conn.query(
          'INSERT INTO activity_inputs (activity_id, input_id, quantity_used) VALUES (?, ?, ?)',
          [activityId, item.input_id, item.quantity_used]
        );
      }
    }

    await conn.commit();
    res.status(201).json({ id: activityId, plot_id, crop_id: crop_id || null, activity_type, activity_date, notes: notes || null });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

module.exports = router;
