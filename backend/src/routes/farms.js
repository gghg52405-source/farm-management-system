const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM farms ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM farms WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Farm not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { name, location, area_hectares } = req.body;
  if (!name || !location) {
    return res.status(400).json({ error: 'name and location are required' });
  }
  try {
    const area = area_hectares ?? 0;
    const [result] = await pool.query(
      'INSERT INTO farms (name, location, area_hectares) VALUES (?, ?, ?)',
      [name, location, area]
    );
    res.status(201).json({ id: result.insertId, name, location, area_hectares: area });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
