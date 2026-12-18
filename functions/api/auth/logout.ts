import { json, type Handler } from "../../lib";

// Encerra a sessão atual no servidor (além de limpar o token no dispositivo).
// POST ou DELETE em /api/auth/logout com o token de sessão.
export const onRequest: Handler = async (context) => {
  const auth = context.request.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (token) {
    await context.env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
  }
  return json({ ok: true });
};