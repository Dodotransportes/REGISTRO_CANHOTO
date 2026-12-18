import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import type { Usuario } from "../types";

export default function Motoristas() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [username, setUsername] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [role, setRole] = useState("motorista");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  async function carregar() {
    setLoading(true);
    try {
      const res = await api.usuarios();
      setUsuarios(res.users);
    } catch {
      setMsg({ type: "error", text: "Erro ao carregar usuários." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function criar(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await api.criarUsuario(username, nome, cpf, role, password);
      setMsg({ type: "ok", text: `${role === "ajudante" ? "Ajudante" : "Motorista"} "${nome}" cadastrado.` });
      setUsername("");
      setNome("");
      setCpf("");
      setPassword("");
      setRole("motorista");
      setShowForm(false);
      carregar();
    } catch (err) {
      setMsg({ type: "error", text: err instanceof ApiError ? err.message : "Erro ao cadastrar." });
    }
  }

  return (
    <div className="form">
      <div className="section-head">
        <h2>Motoristas</h2>
        <button className="btn small primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Fechar" : "+ Novo motorista"}
        </button>
      </div>

      {msg && <div className={`alert ${msg.type === "ok" ? "info" : "error"}`}>{msg.text}</div>}

      {showForm && (
        <form className="form" onSubmit={criar}>
          <label>
            Usuário
            <input value={username} onChange={(e) => setUsername(e.target.value)} required />
          </label>
          <label>
            Nome completo
            <input value={nome} onChange={(e) => setNome(e.target.value)} required />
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
          <div className="role-choice">
            <span className="role-label">Função</span>
            <div className="role-buttons">
              <button
                type="button"
                className={role === "motorista" ? "selected" : ""}
                onClick={() => setRole("motorista")}
              >
                🚚 Motorista
              </button>
              <button
                type="button"
                className={role === "ajudante" ? "selected" : ""}
                onClick={() => setRole("ajudante")}
              >
                🤝 Ajudante
              </button>
            </div>
          </div>
          <label>
            Senha inicial
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          </label>
          <button className="btn primary" type="submit">
            Cadastrar
          </button>
        </form>
      )}

      {loading && <p className="muted">Carregando…</p>}
      {!loading && (
        <div className="lista">
          {usuarios.map((u) => (
            <div className="card" key={u.id}>
              <div className="card-body">
                <strong>{u.nome}</strong>
                <div className="row muted">
                  @{u.username} · {u.role === "admin" ? "Administrador" : u.role === "ajudante" ? "Ajudante" : "Motorista"}
                  {u.cpf ? ` · CPF ${u.cpf.replace(/\D/g, "").replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")}` : ""}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}