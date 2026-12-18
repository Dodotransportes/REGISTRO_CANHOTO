import { getUserByToken, json, type Ctx, type Handler, type UserInfo } from "./lib";

// Rotas públicas (não exigem login)
const PUBLIC_PATHS = ["/api/auth/status", "/api/auth/setup", "/api/auth/login", "/api/auth/logout"];

// Cabeçalhos de segurança aplicados a todas as respostas do app.
const SECURITY_HEADERS: Record<string, string> = {
  // Bloqueia embed em iframes de outros sites (clickjacking)
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "frame-ancestors 'none'",
  // Evita "MIME sniffing"
  "X-Content-Type-Options": "nosniff",
  // Não vaza a URL do app para sites externos
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // Câmera permitida apenas para o próprio app (captura de fotos);
  // sensores não usados ficam desabilitados.
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  // Força HTTPS por 1 ano (inclui subdomínios)
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

export const onRequest: Handler = async (context) => {
  const url = new URL(context.request.url);
  const path = url.pathname;

  const withHeaders = (res: Response): Response => {
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      if (!headers.has(k)) headers.set(k, v);
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  };

  if (!path.startsWith("/api/") || PUBLIC_PATHS.includes(path)) {
    return withHeaders(await context.next());
  }

  const auth = context.request.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return withHeaders(json({ error: "Não autenticado." }, 401));
  }

  const user = await getUserByToken(context.env, token);
  if (!user) {
    return withHeaders(json({ error: "Sessão expirada. Faça login novamente." }, 401));
  }

  (context.data as { user?: UserInfo }).user = user;
  return withHeaders(await context.next());
};