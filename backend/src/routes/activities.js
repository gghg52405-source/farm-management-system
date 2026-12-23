const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAdmin } = require('../middleware/adminAuth');

router.get('/', async (req, res, next) => {
  try {
    const adminId = req.currentAdmin?.id;
    if (!adminId) return res.json([]);
    const [rows] = await pool.query(
      `SELECT a.*, p.name AS plot_name, c.name AS crop_name
       FROM activities a
       LEFT JOIN plots p ON a.plot_id = p.id
       LEFT JOIN crops c ON a.crop_id = c.id
       WHERE a.admin_id = ?
       ORDER BY a.id DESC`,
      [adminId]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const adminId = req.admin.id;
    const { plot_id, crop_id, activity_type, activity_date, notes, inputs } = req.body;

    const [plots] = await conn.query(
      'SELECT id FROM plots WHERE id = ? AND admin_id = ?',
      [plot_id, adminId]
    );
    const [crops] = await conn.query(
      'SELECT id FROM crops WHERE id = ? AND admin_id = ?',
      [crop_id, adminId]
    );
    if (plots.length === 0 || crops.length === 0) {
      return res.status(400).json({ error: 'Invalid plot or crop for this account' });
    }

    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO activities (admin_id, plot_id, crop_id, activity_type, activity_date, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [adminId, plot_id, crop_id, activity_type, activity_date, notes || '']
    );
    const activityId = result.insertId;

    if (Array.isArray(inputs)) {
      for (const item of inputs) {
        if (!item?.input_id || !item?.quantity_used) continue;
        await conn.query(
          'INSERT INTO activity_inputs (activity_id, input_id, quantity_used) VALUES (?, ?, ?)',
          [activityId, item.input_id, item.quantity_used]
        );
        await conn.query(
          'UPDATE inputs SET stock_qty = GREATEST(0, stock_qty - ?) WHERE id = ? AND admin_id = ?',
          [item.quantity_used, item.input_id, adminId]
        );
      }
    }

    await conn.commit();
    const [rows] = await pool.query(
      'SELECT * FROM activities WHERE id = ? AND admin_id = ?',
      [activityId, adminId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const adminId = req.admin.id;
    const { plot_id, crop_id, activity_type, activity_date, notes } = req.body;
    const [result] = await pool.query(
      `UPDATE activities
       SET plot_id = ?, crop_id = ?, activity_type = ?, activity_date = ?, notes = ?
       WHERE id = ? AND admin_id = ?`,
      [plot_id, crop_id, activity_type, activity_date, notes || '', req.params.id, adminId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Activity not found' });
    const [rows] = await pool.query(
      'SELECT * FROM activities WHERE id = ? AND admin_id = ?',
      [req.params.id, adminId]
    );
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const adminId = req.admin.id;
    const [result] = await pool.query(
      'DELETE FROM activities WHERE id = ? AND admin_id = ?',
      [req.params.id, adminId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Activity not found' });
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
