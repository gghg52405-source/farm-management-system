const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, f.name AS farm_name
      FROM plots p
      JOIN farms f ON p.farm_id = f.id
      ORDER BY p.id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { farm_id, name, soil_type, area_hectares } = req.body;
  if (!farm_id || !name) {
    return res.status(400).json({ error: 'farm_id and name are required' });
  }
  try {
    const area = area_hectares ?? 0;
    const [result] = await pool.query(
      'INSERT INTO plots (farm_id, name, soil_type, area_hectares) VALUES (?, ?, ?, ?)',
      [farm_id, name, soil_type || null, area]
    );
    res.status(201).json({ id: result.insertId, farm_id, name, soil_type: soil_type || null, area_hectares: area });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
