import type { Registro, Relatorio, User, Usuario } from "./types";

const TOKEN_KEY = "transp_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(path, { ...options, headers });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* sem corpo */
  }

  if (!res.ok) {
    const msg = (data as { error?: string })?.error || `Erro ${res.status}`;
    if (res.status === 401 && token) {
      setToken(null);
      window.dispatchEvent(new Event("auth-expired"));
    }
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export const api = {
  status: () => request<{ needsSetup: boolean }>("/api/auth/status"),

  setup: (username: string, nome: string, cpf: string, password: string) =>
    request<{ token: string; user: User }>("/api/auth/setup", {
      method: "POST",
      body: JSON.stringify({ username, nome, cpf, password }),
    }),

  login: (username: string, password: string) =>
    request<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  registros: () => request<{ registros: Registro[] }>("/api/registros"),

  criarRegistro: (payload: Partial<Registro>) =>
    request<{ registro: Registro }>("/api/registros", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  ocr: (image: string) =>
    request<{ fields: Record<string, string | null>; error?: string }>("/api/ocr", {
      method: "POST",
      body: JSON.stringify({ image }),
    }),

  uploadFoto: (image: string) =>
    request<{ key: string }>("/api/photos", {
      method: "POST",
      body: JSON.stringify({ image }),
    }),

  fotoUrl: (key: string) => `/api/photos?key=${encodeURIComponent(key)}`,

  usuarios: () => request<{ users: Usuario[] }>("/api/users"),

  criarUsuario: (username: string, nome: string, cpf: string, role: string, password: string) =>
    request<{ ok: boolean }>("/api/users", {
      method: "POST",
      body: JSON.stringify({ username, nome, cpf, role, password }),
    }),

  relatorio: (mes: string) => request<Relatorio>(`/api/relatorio?mes=${mes}`),

  excluirRegistro: (id: number) =>
    request<{ ok: boolean }>(`/api/registros?id=${id}`, { method: "DELETE" }),

  marcarEnviadoWhatsapp: (id: number, enviado: boolean) =>
    request<{ ok: boolean; enviado_whatsapp: number }>(`/api/registros?id=${id}`, {
      method: "PATCH",
      body: JSON.stringify({ enviado_whatsapp: enviado }),
    }),

  logout: () =>
    request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }).catch(() => ({ ok: false })),

  trocarSenha: (current_password: string, new_password: string) =>
    request<{ ok: boolean }>("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password }),
    }),
};