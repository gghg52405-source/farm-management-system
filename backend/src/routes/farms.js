const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAdmin } = require('../middleware/adminAuth');

router.get('/', async (req, res, next) => {
  try {
    if (!adminId) return res.json([]);
    const [rows] = await pool.query(
      'SELECT * FROM farms ORDER BY id DESC',
      []
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const { name, location, area_hectares } = req.body;
    const [result] = await pool.query(
      'INSERT INTO farms (name, location, area_hectares) VALUES (?, ?, ?)',
      [name, location, area_hectares]
    );
    const [rows] = await pool.query(
      'SELECT * FROM farms WHERE id = ?',
      [result.insertId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const { name, location, area_hectares } = req.body;
    const [result] = await pool.query(
      'UPDATE farms SET name = ?, location = ?, area_hectares = ? WHERE id = ?',
      [name, location, area_hectares, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Farm not found' });
    const [rows] = await pool.query(
      'SELECT * FROM farms WHERE id = ?',
      [req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM farms WHERE id = ?',
      [req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Farm not found' });
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
