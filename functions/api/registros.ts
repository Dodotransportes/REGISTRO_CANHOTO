import { json, type Handler } from "../lib";

export type Registro = {
  id: number;
  user_id: number;
  motorista_nome: string;
  data: string;
  hora: string;
  placa_veiculo: string;
  numero_nfe: string | null;
  foto_obs_key: string | null;
  foto_canhoto_key: string | null;
  tem_ocorrencia: number;
  ocorrencia: string | null;
  enviado_whatsapp: number;
  created_at: string;
};

// GET: lista registros. Motorista vê apenas os seus; admin vê todos.
export const onRequestGet: Handler = async (context) => {
  const user = context.data.user!;
  const stmt =
    user.role === "admin"
      ? context.env.DB.prepare(
          "SELECT * FROM registros ORDER BY date(data) DESC, hora DESC, id DESC LIMIT 500"
        )
      : context.env.DB.prepare(
          "SELECT * FROM registros WHERE user_id = ? ORDER BY date(data) DESC, hora DESC, id DESC LIMIT 500"
        );

  const { results } = user.role === "admin"
    ? await stmt.all<Registro>()
    : await stmt.bind(user.id).all<Registro>();

  return json({ registros: results ?? [] });
};

// PATCH ?id=N — marca o registro como enviado via WhatsApp.
// Qualquer usuário autenticado pode marcar os próprios registros; o admin pode marcar qualquer um.
export const onRequestPatch: Handler = async (context) => {
  const user = context.data.user!;
  const id = Number(new URL(context.request.url).searchParams.get("id"));
  if (!id) return json({ error: "Informe o id." }, 400);

  const body = (await context.request.json().catch(() => null)) as {
    enviado_whatsapp?: boolean;
  } | null;
  const enviado = body?.enviado_whatsapp ? 1 : 0;

  if (user.role === "admin") {
    await context.env.DB.prepare("UPDATE registros SET enviado_whatsapp = ? WHERE id = ?")
      .bind(enviado, id)
      .run();
  } else {
    await context.env.DB.prepare("UPDATE registros SET enviado_whatsapp = ? WHERE id = ? AND user_id = ?")
      .bind(enviado, id, user.id)
      .run();
  }
  return json({ ok: true, enviado_whatsapp: enviado });
};

// DELETE ?id=N — exclui um registro. Somente o administrador pode excluir.
export const onRequestDelete: Handler = async (context) => {
  const user = context.data.user!;
  if (user.role !== "admin") {
    return json({ error: "Somente o administrador pode excluir registros." }, 403);
  }
  const id = Number(new URL(context.request.url).searchParams.get("id"));
  if (!id) return json({ error: "Informe o id." }, 400);

  await context.env.DB.prepare("DELETE FROM registros WHERE id = ?").bind(id).run();
  return json({ ok: true });
};

// POST: cria um registro de canhoto assinado.
// Data e hora são gravadas automaticamente no momento do registro (fuso de São Paulo),
// sem possibilidade de alteração. Transportadora/expedidor/destinatário não são coletados.
export const onRequestPost: Handler = async (context) => {
  const user = context.data.user!;
  const body = (await context.request.json().catch(() => null)) as {
    placa_veiculo?: string;
    numero_nfe?: string | null;
    foto_obs_key?: string | null;
    foto_canhoto_key?: string | null;
    tem_ocorrencia?: boolean;
    ocorrencia?: string | null;
  } | null;

  if (!body) return json({ error: "Corpo inválido." }, 400);

  const placa = (body.placa_veiculo || "").trim().toUpperCase();
  if (!/^[A-Z]{3}\d[A-Z\d]\d{2}$|^[A-Z]{3}\d{4}$/.test(placa)) {
    return json({ error: "Placa do veículo inválida (ex.: ABC1D23 ou ABC1234)." }, 400);
  }

  // Data e hora do registro (imutáveis), horário de Brasília
  const now = new Date();
  const data = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(now);

  const str = (v: unknown): string | null => {
    if (v === null || v === undefined) return null;
    const s = String(v).trim();
    return s ? s : null;
  };

  // Foto do canhoto assinado é obrigatória — sem ela, sem registro.
  const fotoCanhoto = str(body.foto_canhoto_key);
  if (!fotoCanhoto) {
    return json({ error: "A foto do canhoto assinado é obrigatória." }, 400);
  }

  const temOcorrencia = body.tem_ocorrencia ? 1 : 0;

  // O nome do motorista/responsável respeita sempre o usuário logado.
  const result = await context.env.DB.prepare(
    `INSERT INTO registros
      (user_id, motorista_nome, data, hora, placa_veiculo, numero_nfe,
       foto_obs_key, foto_canhoto_key, tem_ocorrencia, ocorrencia)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      user.id,
      user.nome,
      data,
      hora,
      placa,
      str(body.numero_nfe),
      str(body.foto_obs_key),
      fotoCanhoto,
      temOcorrencia,
      temOcorrencia ? str(body.ocorrencia) : null
    )
    .run();

  const registro = await context.env.DB.prepare("SELECT * FROM registros WHERE id = ?")
    .bind(Number(result.meta?.last_row_id))
    .first<Registro>();

  return json({ registro }, 201);
};