const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAdmin } = require('../middleware/adminAuth');

router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const adminId = Number(req.admin.id);
    const [rows] = await pool.query(
      `SELECT p.*, f.name AS farm_name
       FROM plots p
       JOIN farms f ON f.id = p.farm_id
       WHERE f.admin_id = ?
       ORDER BY p.id DESC`,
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
    const { farm_id, name, soil_type, area_hectares } = req.body;
    const [farms] = await pool.query(
      'SELECT id FROM farms WHERE id = ? AND admin_id = ?',
      [farm_id, adminId]
    );
    if (!farms.length) return res.status(404).json({ error: 'Farm not found' });

    const [result] = await pool.query(
      'INSERT INTO plots (farm_id, name, soil_type, area_hectares) VALUES (?, ?, ?, ?)',
      [farm_id, name, soil_type, area_hectares]
    );
    const [rows] = await pool.query(
      `SELECT p.*, f.name AS farm_name
       FROM plots p
       JOIN farms f ON f.id = p.farm_id
       WHERE p.id = ? AND f.admin_id = ?`,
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
    const { farm_id, name, soil_type, area_hectares } = req.body;
    const [farms] = await pool.query(
      'SELECT id FROM farms WHERE id = ? AND admin_id = ?',
      [farm_id, adminId]
    );
    if (!farms.length) return res.status(404).json({ error: 'Farm not found' });

    const [result] = await pool.query(
      `UPDATE plots p
       JOIN farms f ON f.id = p.farm_id
       SET p.farm_id = ?, p.name = ?, p.soil_type = ?, p.area_hectares = ?
       WHERE p.id = ? AND f.admin_id = ?`,
      [farm_id, name, soil_type, area_hectares, req.params.id, adminId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Plot not found' });

    const [rows] = await pool.query(
      `SELECT p.*, f.name AS farm_name
       FROM plots p
       JOIN farms f ON f.id = p.farm_id
       WHERE p.id = ? AND f.admin_id = ?`,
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
      `DELETE p FROM plots p
       JOIN farms f ON f.id = p.farm_id
       WHERE p.id = ? AND f.admin_id = ?`,
      [req.params.id, adminId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Plot not found' });
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
