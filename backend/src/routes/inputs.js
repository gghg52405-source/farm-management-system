const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAdmin } = require('../middleware/adminAuth');

router.get('/', async (req, res, next) => {
  try {
    const adminId = req.currentAdmin?.id;
    if (!adminId) return res.json([]);
    const [rows] = await pool.query(
      'SELECT * FROM inputs WHERE admin_id = ? ORDER BY id DESC',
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
    const { name, category, unit, unit_cost, stock_qty } = req.body;
    const [result] = await pool.query(
      'INSERT INTO inputs (admin_id, name, category, unit, unit_cost, stock_qty) VALUES (?, ?, ?, ?, ?, ?)',
      [adminId, name, category, unit, unit_cost, stock_qty]
    );
    const [rows] = await pool.query(
      'SELECT * FROM inputs WHERE id = ? AND admin_id = ?',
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
    const { name, category, unit, unit_cost, stock_qty } = req.body;
    const [result] = await pool.query(
      'UPDATE inputs SET name = ?, category = ?, unit = ?, unit_cost = ?, stock_qty = ? WHERE id = ? AND admin_id = ?',
      [name, category, unit, unit_cost, stock_qty, req.params.id, adminId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Input not found' });
    const [rows] = await pool.query(
      'SELECT * FROM inputs WHERE id = ? AND admin_id = ?',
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
      'DELETE FROM inputs WHERE id = ? AND admin_id = ?',
      [req.params.id, adminId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Input not found' });
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
