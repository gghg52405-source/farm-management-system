const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM inputs ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { name, category, unit, unit_cost, stock_qty } = req.body;
  if (!name || !category || !unit) {
    return res.status(400).json({ error: 'name, category, and unit are required' });
  }
  try {
    const cost = unit_cost ?? 0;
    const stock = stock_qty ?? 0;
    const [result] = await pool.query(
      'INSERT INTO inputs (name, category, unit, unit_cost, stock_qty) VALUES (?, ?, ?, ?, ?)',
      [name, category, unit, cost, stock]
    );
    res.status(201).json({ id: result.insertId, name, category, unit, unit_cost: cost, stock_qty: stock });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
