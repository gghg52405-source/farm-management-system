const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM crops ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { name, variety, season } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  try {
    const [result] = await pool.query(
      'INSERT INTO crops (name, variety, season) VALUES (?, ?, ?)',
      [name, variety || null, season || null]
    );
    res.status(201).json({ id: result.insertId, name, variety: variety || null, season: season || null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
