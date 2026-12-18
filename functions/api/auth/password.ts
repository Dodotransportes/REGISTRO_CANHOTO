import { hashPassword, json, verifyPassword, type Handler } from "../../lib";

// POST: troca a senha do próprio usuário.
// Corpo: { current_password, new_password }
export const onRequestPost: Handler = async (context) => {
  const user = context.data.user!;
  const body = (await context.request.json().catch(() => null)) as {
    current_password?: string;
    new_password?: string;
  } | null;

  const current = body?.current_password || "";
  const next = body?.new_password || "";

  if (next.length < 8) {
    return json({ error: "A nova senha precisa ter pelo menos 8 caracteres." }, 400);
  }

  const row = await context.env.DB.prepare(
    "SELECT password_hash, salt FROM users WHERE id = ?"
  )
    .bind(user.id)
    .first<{ password_hash: string; salt: string }>();

  if (!row || !(await verifyPassword(current, row.password_hash, row.salt))) {
    return json({ error: "Senha atual incorreta." }, 401);
  }

  const { hash, salt } = await hashPassword(next);
  await context.env.DB.prepare("UPDATE users SET password_hash = ?, salt = ? WHERE id = ?")
    .bind(hash, salt, user.id)
    .run();

  return json({ ok: true });
};