import { extFromContentType, json, type Handler } from "../lib";

// POST: salva uma foto no R2 (corpo JSON { image: dataURL, contentType })
export const onRequestPost: Handler = async (context) => {
  const body = (await context.request.json().catch(() => null)) as {
    image?: string;
    contentType?: string;
  } | null;

  const image = body?.image || "";
  const match = image.match(/^data:(image\/[a-z+]+);base64,(.+)$/i);
  if (!match) {
    return json({ error: "Imagem inválida." }, 400);
  }

  const contentType = match[1].toLowerCase();
  const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
  if (bytes.length > 8 * 1024 * 1024) {
    return json({ error: "Imagem muito grande (máximo 8 MB)." }, 400);
  }

  const key = `fotos/${crypto.randomUUID()}.${extFromContentType(contentType)}`;
  await context.env.PHOTOS.put(key, bytes, {
    httpMetadata: { contentType }
  });

  return json({ key });
};

// GET ?key=fotos/xxx.jpg: devolve a foto para exibição (somente usuários logados, via middleware)
export const onRequestGet: Handler = async (context) => {
  const key = new URL(context.request.url).searchParams.get("key") || "";
  if (!/^fotos\/[\w.-]+$/.test(key)) {
    return json({ error: "Chave inválida." }, 400);
  }

  const object = await context.env.PHOTOS.get(key);
  if (!object) {
    return json({ error: "Foto não encontrada." }, 404);
  }

  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType || "image/jpeg",
      "Cache-Control": "private, max-age=86400"
    }
  });
};