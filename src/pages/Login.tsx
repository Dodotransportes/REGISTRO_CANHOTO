import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import type { User } from "../types";
import type { Theme } from "../App";

type Props = {
  needsSetup: boolean;
  theme: Theme;
  onToggleTheme: () => void;
  onAuth: (token: string, user: User) => void;
};

export default function Login({ needsSetup, theme, onToggleTheme, onAuth }: Props) {
  const [username, setUsername] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = needsSetup
        ? await api.setup(username, nome, cpf, password)
        : await api.login(username, password);
      onAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao conectar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-wrap">
      <button
        className="theme-toggle corner"
        onClick={onToggleTheme}
        title={theme === "dark" ? "Tema claro" : "Tema escuro"}
        aria-label="Alternar tema"
      >
        {theme === "dark" ? "☀" : "☾"}
      </button>

      <div className="login-card hud-panel">
        <img
          className="login-logo"
          src={theme === "dark" ? "/logo-dark.png" : "/logo-light.png"}
          alt="Dodô Transportes Refrigerados"
        />
        <h1 className="login-title">Sistema de Registro</h1>
        <p className="muted login-sub">
          {needsSetup
            ? "Primeiro acesso — cadastre seu nome completo e CPF"
            : "Acesse sua conta"}
        </p>

        <form onSubmit={submit}>
          <label>
            Usuário
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="ex.: charles"
              required
            />
          </label>

          {needsSetup && (
            <>
              <label>
                Nome completo
                <input
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="ex.: Charles Ferreira"
                  required
                />
              </label>

              <label>
                CPF
                <input
                  value={cpf}
                  onChange={(e) => setCpf(e.target.value.replace(/\D/g, "").slice(0, 11))}
                  placeholder="000.000.000-00"
                  inputMode="numeric"
                  required
                />
              </label>
            </>
          )}

          <label>
            Senha
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={needsSetup ? "new-password" : "current-password"}
              placeholder={needsSetup ? "mínimo 8 caracteres" : "••••••"}
              required
              minLength={8}
            />
          </label>

          {error && <div className="alert error">{error}</div>}

          <button className="btn primary block" disabled={loading}>
            {loading ? "Aguarde…" : needsSetup ? "Criar conta e entrar" : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}