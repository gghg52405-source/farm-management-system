const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAdmin } = require('../middleware/adminAuth');

router.get('/', async (req, res, next) => {
  try {
    const adminId = req.currentAdmin?.id;
    if (!adminId) return res.json([]);
    const [rows] = await pool.query(
      `SELECT p.*, f.name AS farm_name
       FROM plots p
       LEFT JOIN farms f ON p.farm_id = f.id
       WHERE p.admin_id = ?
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
    const adminId = req.admin.id;
    const { farm_id, name, soil_type, area_hectares } = req.body;
    const [farms] = await pool.query(
      'SELECT id FROM farms WHERE id = ? AND admin_id = ?',
      [farm_id, adminId]
    );
    if (farms.length === 0) {
      return res.status(400).json({ error: 'Invalid farm for this account' });
    }
    const [result] = await pool.query(
      'INSERT INTO plots (admin_id, farm_id, name, soil_type, area_hectares) VALUES (?, ?, ?, ?, ?)',
      [adminId, farm_id, name, soil_type, area_hectares]
    );
    const [rows] = await pool.query(
      'SELECT * FROM plots WHERE id = ? AND admin_id = ?',
      [result.insertId, adminId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const adminId = req.admin.id;
    const { farm_id, name, soil_type, area_hectares } = req.body;
    const [result] = await pool.query(
      'UPDATE plots SET farm_id = ?, name = ?, soil_type = ?, area_hectares = ? WHERE id = ? AND admin_id = ?',
      [farm_id, name, soil_type, area_hectares, req.params.id, adminId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Plot not found' });
    const [rows] = await pool.query(
      'SELECT * FROM plots WHERE id = ? AND admin_id = ?',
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
      'DELETE FROM plots WHERE id = ? AND admin_id = ?',
      [req.params.id, adminId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Plot not found' });
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
