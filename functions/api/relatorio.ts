import { json, type Handler } from "../lib";

type Linha = {
  id: number;
  motorista_nome: string;
  data: string;
  hora: string;
  placa_veiculo: string;
  numero_nfe: string | null;
  foto_canhoto_key: string | null;
  tem_ocorrencia: number;
  ocorrencia: string | null;
  enviado_whatsapp: number;
};

// GET ?mes=YYYY-MM — relatório mensal (somente admin).
// Retorna os registros do mês e um resumo para a tela de relatórios.
export const onRequestGet: Handler = async (context) => {
  const user = context.data.user!;
  const mes = new URL(context.request.url).searchParams.get("mes") || "";
  if (!/^\d{4}-\d{2}$/.test(mes)) {
    return json({ error: "Informe o mês no formato YYYY-MM." }, 400);
  }

  // Motorista/Ajudante vê apenas os próprios registros; o admin vê todos.
  const stmt =
    user.role === "admin"
      ? context.env.DB.prepare(
          `SELECT id, motorista_nome, data, hora, placa_veiculo, numero_nfe,
                  foto_canhoto_key, tem_ocorrencia, ocorrencia, enviado_whatsapp
           FROM registros
           WHERE strftime('%Y-%m', data) = ?
           ORDER BY data, hora`
        ).bind(mes)
      : context.env.DB.prepare(
          `SELECT id, motorista_nome, data, hora, placa_veiculo, numero_nfe,
                  foto_canhoto_key, tem_ocorrencia, ocorrencia, enviado_whatsapp
           FROM registros
           WHERE user_id = ? AND strftime('%Y-%m', data) = ?
           ORDER BY data, hora`
        ).bind(user.id, mes);

  const { results } = await stmt.all<Linha>();

  const registros = results ?? [];
  const resumo = {
    mes,
    total: registros.length,
    comOcorrencia: registros.filter((r) => r.tem_ocorrencia === 1).length,
    comCanhoto: registros.filter((r) => r.foto_canhoto_key).length,
    enviadosWhatsapp: registros.filter((r) => r.enviado_whatsapp === 1).length,
    motoristas: [...new Set(registros.map((r) => r.motorista_nome))].length
  };

  return json({ resumo, registros });
};