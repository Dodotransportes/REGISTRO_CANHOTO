import { createSession, json, verifyPassword, type Handler } from "../../lib";

// Proteção contra força bruta: após 5 tentativas falhas o usuário fica
// bloqueado por 15 minutos. O bloqueado desbloqueia sozinho após o prazo.
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

export const onRequestPost: Handler = async (context) => {
  const body = (await context.request.json().catch(() => null)) as {
    username?: string;
    password?: string;
  } | null;

  const username = (body?.username || "").trim().toLowerCase();
  const password = body?.password || "";

  if (!username || !password) {
    return json({ error: "Informe usuário e senha." }, 400);
  }
  if (username.length > 64) {
    return json({ error: "Usuário ou senha incorretos." }, 401);
  }

  // verifica bloqueio por tentativas falhas
  const attempt = await context.env.DB.prepare(
    "SELECT fails, locked_until FROM login_attempts WHERE username = ?"
  )
    .bind(username)
    .first<{ fails: number; locked_until: number }>();

  const now = Date.now();
  if (attempt && attempt.locked_until > now) {
    const mins = Math.ceil((attempt.locked_until - now) / 60000);
    return json(
      { error: `Muitas tentativas incorretas. Tente novamente em ${mins} minuto(s).` },
      429
    );
  }

  const user = await context.env.DB.prepare(
    "SELECT id, username, nome, role, password_hash, salt FROM users WHERE username = ?"
  )
    .bind(username)
    .first<{ id: number; username: string; nome: string; role: string; password_hash: string; salt: string }>();

  const ok =
    !!user && (await verifyPassword(password, user.password_hash, user.salt));

  if (!ok) {
    // registra a tentativa falha e possível bloqueio
    const fails = (attempt?.fails ?? 0) + 1;
    const lockedUntil = fails >= MAX_FAILS ? now + LOCK_MS : 0;
    await context.env.DB.prepare(
      `INSERT INTO login_attempts (username, fails, locked_until) VALUES (?, ?, ?)
       ON CONFLICT(username) DO UPDATE SET fails = excluded.fails, locked_until = excluded.locked_until`
    )
      .bind(username, fails >= MAX_FAILS ? 0 : fails, lockedUntil)
      .run();
    // mensagem genérica: não revela se o usuário existe
    return json({ error: "Usuário ou senha incorretos." }, 401);
  }

  // login bem-sucedido: zera o contador de tentativas
  await context.env.DB.prepare("DELETE FROM login_attempts WHERE username = ?")
    .bind(username)
    .run();

  const token = await createSession(context.env, user.id);
  return json({ token, user: { username: user.username, nome: user.nome, role: user.role } });
};