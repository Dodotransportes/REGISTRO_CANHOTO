import { hashPassword, json, validarCpf, type Handler } from "../lib";

// GET: lista usuários (somente admin)
export const onRequestGet: Handler = async (context) => {
  const user = context.data.user!;
  if (user.role !== "admin") return json({ error: "Acesso restrito." }, 403);

  const { results } = await context.env.DB.prepare(
    "SELECT id, username, nome, cpf, role, created_at FROM users ORDER BY nome"
  ).all();
  return json({ users: results ?? [] });
};

// POST: cadastra um novo usuário — motorista ou ajudante (somente admin)
export const onRequestPost: Handler = async (context) => {
  const user = context.data.user!;
  if (user.role !== "admin") return json({ error: "Acesso restrito." }, 403);

  const body = (await context.request.json().catch(() => null)) as {
    username?: string;
    nome?: string;
    cpf?: string;
    role?: string;
    password?: string;
  } | null;

  const username = (body?.username || "").trim().toLowerCase();
  const nome = (body?.nome || "").trim();
  const cpf = (body?.cpf || "").replace(/\D/g, "");
  const role = body?.role === "ajudante" ? "ajudante" : "motorista";
  const password = body?.password || "";

  if (!username || !nome || password.length < 8) {
    return json({ error: "Informe usuário, nome completo e senha com pelo menos 8 caracteres." }, 400);
  }
  if (!validarCpf(cpf)) {
    return json({ error: "CPF inválido." }, 400);
  }
  if (!/^[a-z0-9._-]{3,}$/.test(username)) {
    return json({ error: "Usuário deve ter ao menos 3 caracteres (letras, números, . _ -)." }, 400);
  }

  const exists = await context.env.DB.prepare("SELECT id FROM users WHERE username = ?")
    .bind(username)
    .first();
  if (exists) return json({ error: "Já existe um usuário com esse nome." }, 409);

  const { hash, salt } = await hashPassword(password);
  await context.env.DB.prepare(
    "INSERT INTO users (username, nome, cpf, role, password_hash, salt) VALUES (?, ?, ?, ?, ?, ?)"
  )
    .bind(username, nome, cpf, role, hash, salt)
    .run();

  return json({ ok: true }, 201);
};