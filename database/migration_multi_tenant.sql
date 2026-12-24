ALTER TABLE farms
  ADD COLUMN admin_id INT NULL AFTER id,
  ADD INDEX idx_farms_admin_id (admin_id);

ALTER TABLE inputs
  ADD COLUMN admin_id INT NULL AFTER id,
  ADD INDEX idx_inputs_admin_id (admin_id);

UPDATE farms SET admin_id = 1 WHERE admin_id IS NULL;
UPDATE inputs SET admin_id = 1 WHERE admin_id IS NULL;

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NULL,
  actor_name VARCHAR(120) NULL,
  actor VARCHAR(120) NULL,
  action VARCHAR(64) NOT NULL,
  resource VARCHAR(120) NULL,
  ip VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_admin_id (admin_id)
);
