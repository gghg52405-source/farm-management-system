USE farm_management;

INSERT INTO farms (name, location, area_hectares) VALUES
  ('Kampong Cham Agro Farm', 'Kampong Cham', 12.50);

INSERT INTO plots (farm_id, name, soil_type, area_hectares) VALUES
  (1, 'Plot A1', 'Loam', 4.00),
  (1, 'Plot A2', 'Clay Loam', 5.50);

INSERT INTO crops (name, variety, season) VALUES
  ('Jasmine Rice', 'Phka Rumduol', 'Wet Season'),
  ('Sweet Corn', 'Hybrid 88', 'Dry Season');

INSERT INTO inputs (name, category, unit, unit_cost, stock_qty) VALUES
  ('NPK 16-20-0', 'fertilizer', 'kg', 1.45, 500.00),
  ('Organic Compost', 'fertilizer', 'kg', 0.60, 1200.00);

INSERT INTO activities (plot_id, crop_id, activity_type, activity_date, notes) VALUES
  (1, 1, 'planting', '2026-06-15', 'Initial transplanting'),
  (1, 1, 'fertilizing', '2026-07-05', 'First basal application');

INSERT INTO activity_inputs (activity_id, input_id, quantity_used) VALUES
  (2, 1, 120.00),
  (2, 2, 200.00);
