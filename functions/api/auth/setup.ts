import { createSession, hashPassword, json, validarCpf, type Handler } from "../../lib";

// Primeiro acesso: cria o usuário administrador informando apenas
// nome completo e CPF (além do usuário e senha de login).
// A criação de usuários e a escolha de função (Motorista/Ajudante)
// é feita apenas pelo administrador, na aba "Motoristas".
export const onRequestPost: Handler = async (context) => {
  const body = (await context.request.json().catch(() => null)) as {
    username?: string;
    nome?: string;
    cpf?: string;
    password?: string;
  } | null;

  const username = (body?.username || "").trim().toLowerCase();
  const nome = (body?.nome || "").trim();
  const cpf = (body?.cpf || "").replace(/\D/g, "");
  const password = body?.password || "";

  if (!username || !nome || password.length < 8) {
    return json(
      { error: "Preencha usuário, nome completo e uma senha com pelo menos 8 caracteres." },
      400
    );
  }
  if (!validarCpf(cpf)) {
    return json({ error: "CPF inválido." }, 400);
  }

  const count = await context.env.DB.prepare("SELECT COUNT(*) AS total FROM users").first<{
    total: number;
  }>();
  if ((count?.total ?? 0) > 0) {
    return json({ error: "A configuração já foi concluída." }, 403);
  }

  const { hash, salt } = await hashPassword(password);
  const result = await context.env.DB.prepare(
    "INSERT INTO users (username, nome, cpf, role, password_hash, salt) VALUES (?, ?, ?, 'admin', ?, ?)"
  )
    .bind(username, nome, cpf, hash, salt)
    .run();

  const token = await createSession(context.env, Number(result.meta?.last_row_id));
  return json({ token, user: { username, nome, role: "admin" } });
};