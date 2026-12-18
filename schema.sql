-- Esquema do banco D1 (transportador-db)
-- Aplicar com: npx wrangler d1 execute transportador-db --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  cpf TEXT,
  role TEXT NOT NULL DEFAULT 'motorista', -- 'admin', 'motorista' ou 'ajudante'
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Migração para bancos já criados (rode apenas se a tabela users já existir):
--   ALTER TABLE users ADD COLUMN cpf TEXT;

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Proteção contra força bruta no login: conta tentativas falhas por usuário.
CREATE TABLE IF NOT EXISTS login_attempts (
  username TEXT PRIMARY KEY,
  fails INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS registros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  motorista_nome TEXT NOT NULL,
  data TEXT NOT NULL,            -- YYYY-MM-DD (gravada automaticamente no registro)
  hora TEXT NOT NULL,            -- HH:MM (gravada automaticamente no registro)
  placa_veiculo TEXT NOT NULL,
  numero_nfe TEXT,
  foto_obs_key TEXT,             -- chave da foto de observações escritas no R2
  foto_canhoto_key TEXT,         -- chave da foto do canhoto assinado no R2
  tem_ocorrencia INTEGER NOT NULL DEFAULT 0,  -- 1 se houve ocorrência na entrega
  ocorrencia TEXT,               -- descrição da ocorrência
  enviado_whatsapp INTEGER NOT NULL DEFAULT 0, -- 1 quando o registro foi enviado via WhatsApp
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Migração para bancos já criados com o esquema antigo:
--   ALTER TABLE registros ADD COLUMN tem_ocorrencia INTEGER NOT NULL DEFAULT 0;
--   ALTER TABLE registros ADD COLUMN enviado_whatsapp INTEGER NOT NULL DEFAULT 0;
--   (as colunas transportador/expedidor/destinatario podem ser ignoradas ou removidas)

CREATE INDEX IF NOT EXISTS idx_registros_user ON registros(user_id);
CREATE INDEX IF NOT EXISTS idx_registros_data ON registros(data DESC);