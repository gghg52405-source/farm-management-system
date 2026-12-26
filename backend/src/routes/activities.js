const ACTIVITY_TYPE_MAP = {
  planting: 'planting',
  irrigation: 'irrigation',
  fertilizing: 'fertilizing',
  pest_control: 'pest_control',
  harvest: 'harvest',
  harvesting: 'harvest',
  'ដាំដុះ': 'planting',
  'ស្រោចស្រព': 'irrigation',
  'ដាក់ជី': 'fertilizing',
  'កម្ចាត់សត្វល្អិត': 'pest_control',
  'ប្រមូលផល': 'harvest',
};
const normalizeActivityType = (val) => ACTIVITY_TYPE_MAP[String(val ?? '').trim()] || null;

const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAdmin } = require('../middleware/adminAuth');

router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const adminId = Number(req.admin.id);
    const [rows] = await pool.query(
      `SELECT a.*, p.name AS plot_name, c.name AS crop_name
       FROM activities a
       JOIN plots p ON p.id = a.plot_id
       JOIN farms f ON f.id = p.farm_id
       LEFT JOIN crops c ON c.id = a.crop_id
       WHERE f.admin_id = ?
       ORDER BY a.id DESC`,
      [adminId]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const adminId = Number(req.admin.id);
    const { plot_id, crop_id, activity_type: raw_activity_type, activity_date, notes, inputs } = req.body;
  const activity_type = normalizeActivityType(raw_activity_type);
  if (!activity_type) return res.status(400).json({ message: 'Invalid activity_type' });

    const [plots] = await pool.query(
      `SELECT p.id FROM plots p
       JOIN farms f ON f.id = p.farm_id
       WHERE p.id = ? AND f.admin_id = ?`,
      [plot_id, adminId]
    );
    if (!plots.length) return res.status(404).json({ error: 'Plot not found' });

    if (crop_id) {
      const [crops] = await pool.query(
        'SELECT id FROM crops WHERE id = ? AND admin_id = ?',
        [crop_id, adminId]
      );
      if (!crops.length) return res.status(404).json({ error: 'Crop not found' });
    }

    const [result] = await pool.query(
      'INSERT INTO activities (plot_id, crop_id, activity_type, activity_date, notes) VALUES (?, ?, ?, ?, ?)',
      [plot_id, crop_id || null, activity_type, activity_date, notes || null]
    );

    if (Array.isArray(inputs)) {
      for (const item of inputs) {
        if (!item?.input_id || !item?.quantity_used) continue;
        const [ownedInputs] = await pool.query(
          'SELECT id FROM inputs WHERE id = ? AND admin_id = ?',
          [item.input_id, adminId]
        );
        if (!ownedInputs.length) continue;

        await pool.query(
          'INSERT INTO activity_inputs (activity_id, input_id, quantity_used) VALUES (?, ?, ?)',
          [result.insertId, item.input_id, item.quantity_used]
        );
        await pool.query(
          'UPDATE inputs SET stock_qty = GREATEST(0, stock_qty - ?) WHERE id = ? AND admin_id = ?',
          [item.quantity_used, item.input_id, adminId]
        );
      }
    }

    const [rows] = await pool.query(
      `SELECT a.*
       FROM activities a
       JOIN plots p ON p.id = a.plot_id
       JOIN farms f ON f.id = p.farm_id
       WHERE a.id = ? AND f.admin_id = ?`,
      [result.insertId, adminId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const adminId = Number(req.admin.id);
    const { plot_id, crop_id, activity_type: raw_activity_type, activity_date, notes } = req.body;
  const activity_type = normalizeActivityType(raw_activity_type);
  if (!activity_type) return res.status(400).json({ message: 'Invalid activity_type' });

    const [plots] = await pool.query(
      `SELECT p.id FROM plots p
       JOIN farms f ON f.id = p.farm_id
       WHERE p.id = ? AND f.admin_id = ?`,
      [plot_id, adminId]
    );
    if (!plots.length) return res.status(404).json({ error: 'Plot not found' });

    if (crop_id) {
      const [crops] = await pool.query(
        'SELECT id FROM crops WHERE id = ? AND admin_id = ?',
        [crop_id, adminId]
      );
      if (!crops.length) return res.status(404).json({ error: 'Crop not found' });
    }

    const [result] = await pool.query(
      `UPDATE activities a
       JOIN plots p ON p.id = a.plot_id
       JOIN farms f ON f.id = p.farm_id
       SET a.plot_id = ?, a.crop_id = ?, a.activity_type = ?, a.activity_date = ?, a.notes = ?
       WHERE a.id = ? AND f.admin_id = ?`,
      [plot_id, crop_id || null, activity_type, activity_date, notes || null, req.params.id, adminId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Activity not found' });

    const [rows] = await pool.query(
      `SELECT a.*
       FROM activities a
       JOIN plots p ON p.id = a.plot_id
       JOIN farms f ON f.id = p.farm_id
       WHERE a.id = ? AND f.admin_id = ?`,
      [req.params.id, adminId]
    );
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const adminId = Number(req.admin.id);
    const [result] = await pool.query(
      `DELETE a FROM activities a
       JOIN plots p ON p.id = a.plot_id
       JOIN farms f ON f.id = p.farm_id
       WHERE a.id = ? AND f.admin_id = ?`,
      [req.params.id, adminId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Activity not found' });
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
