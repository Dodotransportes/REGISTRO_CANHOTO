import { extractJson, json, type Handler } from "../lib";

// Recebe a foto (data URL base64) e extrai dados automaticamente usando Workers AI (visão).
// Do CANHOTO assinado é possível ler: placa do veículo, nº da NF (se escrito no documento)
// e observações/ocorrências escritas à mão.
export const onRequestPost: Handler = async (context) => {
  const body = (await context.request.json().catch(() => null)) as {
    image?: string; // data URL: data:image/jpeg;base64,...
  } | null;

  const image = body?.image || "";

  if (!image.startsWith("data:image/")) {
    return json({ error: "Envie uma imagem válida (base64)." }, 400);
  }
  // limite de tamanho (evita abuso do endpoint de IA)
  if (image.length > 11 * 1024 * 1024) {
    return json({ error: "Imagem muito grande (máximo 8 MB)." }, 400);
  }

  const prompt = `Você lê canhotos de entrega e documentos de transporte brasileiros. Analise a foto e responda SOMENTE com um objeto JSON válido, sem comentários, no formato:
{
  "placa": "placa do veículo se aparecer no documento, no formato ABC1D23 (ou ABC1234), ou null",
  "numero_nfe": "número da nota fiscal se aparecer no documento, ou null",
  "ocorrencia": "observação ou ocorrência escrita à mão no documento (ex.: mercadoria avariada, destinatário ausente), ou null"
}
Se um campo não estiver visível na imagem, use null. Não invente valores.`;

  try {
    const model = context.env.AI_MODEL || "@cf/meta/llama-3.2-11b-vision-instruct";
    const result = (await context.env.AI.run(model, {
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: image } }
          ]
        }
      ],
      max_tokens: 256
    })) as { response?: string };

    const parsed = extractJson(result?.response || "");
    if (!parsed) {
      return json(
        { error: "Não foi possível ler a foto automaticamente. Preencha os campos manualmente.", fields: {} },
        200
      );
    }

    const str = (v: unknown): string | null => {
      if (v === null || v === undefined) return null;
      const s = String(v).trim();
      if (!s || /^(null|none|-)$/i.test(s)) return null;
      return s;
    };

    return json({
      fields: {
        placa: str(parsed.placa)?.toUpperCase() ?? null,
        numero_nfe: str(parsed.numero_nfe),
        ocorrencia: str(parsed.ocorrencia)
      }
    });
  } catch {
    return json(
      { error: "Falha ao ler a foto automaticamente. Preencha os campos manualmente.", fields: {} },
      200
    );
  }
};