-- ----------------------------------------------------------------------------
-- Migración: auditoría con IP y agente de usuario.
-- Aplica solo a bases creadas antes de enero de 2026. En una instalación nueva
-- database/schema.sql ya incluye estas columnas.
--
-- Uso:
--   mysql -h <host> -u <usuario> -p <base> < database/migrations/2026-01-bitacora-ip-user-agent.sql
-- ----------------------------------------------------------------------------
ALTER TABLE bitacora
  ADD COLUMN ip_origen VARCHAR(45) NULL AFTER detalle,
  ADD COLUMN user_agent VARCHAR(255) NULL AFTER ip_origen;
