-- Usuário principal (administrador) — usuário: charles
-- Aplicar junto com o schema.sql:
--   npx wrangler d1 execute transportador-db --remote --file=schema.sql
--   npx wrangler d1 execute transportador-db --remote --file=seed.sql
-- (Se este seed não for aplicado, o app oferece a criação do administrador no primeiro acesso.)

INSERT INTO users (username, nome, role, password_hash, salt)
VALUES (
  'charles',
  'Charles Alves',
  'admin',
  '2dc2ab71beebc3546d84c29147a73e5a784eb49595023fd44b61f9ff306470a0',
  '0088508cbbf603d03078892d87254a2b'
);