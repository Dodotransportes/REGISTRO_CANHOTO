import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import type { Registro, User } from "../types";
import type { Theme } from "../App";
import NovoRegistro from "./NovoRegistro";
import Motoristas from "./Motoristas";
import Relatorios from "./Relatorios";
import Foto from "./Foto";
import { useInstallApp } from "../useInstallApp";

type Props = {
  user: User;
  theme: Theme;
  onToggleTheme: () => void;
  onLogout: () => void;
};

type Tab = "registros" | "novo" | "motoristas" | "relatorios";

const POLL_MS = 5000; // feed em tempo real

export default function Painel({ user, theme, onToggleTheme, onLogout }: Props) {
  const isAdmin = user.role === "admin";
  // Motorista/Ajudante só registra canhotos; o painel fica com o ADM.
  const [tab, setTab] = useState<Tab>(isAdmin ? "registros" : "novo");
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [novosIds, setNovosIds] = useState<Set<number>>(new Set());
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const install = useInstallApp();
  const conhecidos = useRef<Set<number>>(new Set());

  const carregar = useCallback(
    async (silencioso = false) => {
      if (!isAdmin) return;
      if (!silencioso) setLoading(true);
      setError(null);
      try {
        const { registros } = await api.registros();
        const novos = registros.filter((r) => !conhecidos.current.has(r.id)).map((r) => r.id);
        const primeiraVez = conhecidos.current.size === 0;
        conhecidos.current = new Set(registros.map((r) => r.id));
        // destaca como "NOVO" apenas registros que chegaram via polling (não na primeira carga)
        if (novos.length && !primeiraVez) {
          setNovosIds((prev) => new Set([...prev, ...novos]));
          setTimeout(() => setNovosIds(new Set()), 10000);
        }
        setRegistros(registros);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Erro ao carregar registros.");
      } finally {
        setLoading(false);
      }
    },
    [isAdmin]
  );

  useEffect(() => {
    carregar();
    if (!isAdmin) return;
    const id = setInterval(() => carregar(true), POLL_MS);
    return () => clearInterval(id);
  }, [carregar, isAdmin]);

  async function excluir(id: number, descricao: string) {
    if (!confirm(`Excluir o registro ${descricao}?`)) return;
    try {
      await api.excluirRegistro(id);
      setRegistros((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Erro ao excluir.");
    }
  }

  // Gráfico: registros por dia dos últimos 14 dias
  const grafico = buildGrafico(registros);

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-brand">
          <img
            className="brand-logo"
            src={theme === "dark" ? "/logo-dark.png" : "/logo-light.png"}
            alt="Dodô"
          />
          <div>
            <div className="brand-name">
              {user.nome}{" "}
              <span className="badge">
                {user.role === "admin" ? "Admin" : user.role === "ajudante" ? "Ajudante" : "Motorista"}
              </span>
            </div>
            <div className="topbar-sub">Registro de canhotos assinados</div>
          </div>
        </div>
        <div className="topbar-actions">
          {install.canInstall && (
            <button
              className="btn primary small"
              onClick={install.install}
              title="Instalar o aplicativo neste dispositivo"
            >
              ⬇ Instalar app
            </button>
          )}
          <button
            className="theme-toggle"
            onClick={onToggleTheme}
            title={theme === "dark" ? "Tema claro" : "Tema escuro"}
            aria-label="Alternar tema"
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
          <button
            className="btn ghost small"
            onClick={() => setMostrarSenha(true)}
            title="Trocar minha senha"
          >
            🔒 Senha
          </button>
          <button className="btn ghost small" onClick={onLogout}>
            Sair
          </button>
        </div>
      </header>

      <nav className="tabs">
        {isAdmin && (
          <button className={tab === "registros" ? "active" : ""} onClick={() => setTab("registros")}>
            Registros
          </button>
        )}
        <button className={tab === "novo" ? "active" : ""} onClick={() => setTab("novo")}>
          + Novo canhoto
        </button>
        {isAdmin && (
          <button className={tab === "motoristas" ? "active" : ""} onClick={() => setTab("motoristas")}>
            Motoristas
          </button>
        )}
        <button className={tab === "relatorios" ? "active" : ""} onClick={() => setTab("relatorios")}>
          Relatórios
        </button>
      </nav>

      <main className="content">
        {error && <div className="alert error">{error}</div>}

        {tab === "registros" && isAdmin && (
          <>
            <div className="grafico-card card report-card">
              <div className="section-head">
                <h2>Registros — últimos 14 dias</h2>
                <span className="muted feed-status">
                  <span className="pulse" /> ao vivo
                </span>
              </div>
              <div className="grafico" role="img" aria-label="Gráfico de registros por dia">
                {grafico.dias.map((d) => (
                  <div key={d.dia} className="grafico-col" title={`${fmtDataCurta(d.dia)}: ${d.total}`}>
                    <div className="grafico-bar-wrap">
                      <div
                        className="grafico-bar"
                        style={{ height: `${(d.total / grafico.max) * 100}%` }}
                      >
                        {d.total > 0 && <span className="grafico-num">{d.total}</span>}
                      </div>
                    </div>
                    <em>{fmtDataCurta(d.dia)}</em>
                  </div>
                ))}
              </div>
              <div className="resumo-grid" style={{ marginTop: 14 }}>
                <div className="resumo-item">
                  <strong>{registros.length}</strong>
                  <span>total</span>
                </div>
                <div className="resumo-item">
                  <strong>{registros.filter((r) => r.data === hojeISO()).length}</strong>
                  <span>hoje</span>
                </div>
                <div className="resumo-item">
                  <strong>{registros.filter((r) => r.tem_ocorrencia === 1).length}</strong>
                  <span>ocorrências</span>
                </div>
              </div>
            </div>

            <div className="section-head" style={{ marginTop: 18 }}>
              <h2>Feed de registros</h2>
              <span className="muted">{registros.length} registro(s)</span>
            </div>

            {loading ? (
              <p className="muted">Carregando…</p>
            ) : registros.length === 0 ? (
              <div className="empty">
                <p>Nenhum registro ainda.</p>
                <button className="btn primary" onClick={() => setTab("novo")}>
                  Registrar primeiro canhoto
                </button>
              </div>
            ) : (
              <div className="lista">
                {registros.map((r) => (
                  <article
                    key={r.id}
                    className={`card ${novosIds.has(r.id) ? "card-novo" : ""}`}
                  >
                    <div className="card-fotos">
                      <Foto fotoKey={r.foto_canhoto_key} label="Canhoto" />
                      <Foto fotoKey={r.foto_obs_key} label="Observações" />
                    </div>
                    <div className="card-body">
                      <div className="row strong">
                        {formatDate(r.data)} · {r.hora} · {r.placa_veiculo}
                        {novosIds.has(r.id) && <span className="badge novo">NOVO</span>}
                        {r.enviado_whatsapp === 1 && (
                          <span className="badge enviado">✓ Enviado</span>
                        )}
                      </div>
                      {r.numero_nfe && (
                        <div className="row">
                          NF nº <b>{r.numero_nfe}</b>
                        </div>
                      )}
                      <div className="row muted">Responsável: {r.motorista_nome}</div>
                      {r.tem_ocorrencia === 1 && (
                        <div className="alert warn">
                          ⚠ Ocorrência: {r.ocorrencia || "registrada"}
                        </div>
                      )}
                      <div className="row card-actions">
                        <button
                          className="btn ghost small danger"
                          onClick={() => excluir(r.id, `de ${r.placa_veiculo} (${formatDate(r.data)})`)}
                        >
                          🗑 Excluir
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "novo" && (
          <NovoRegistro
            user={user}
            onSaved={() => {
              setTab(isAdmin ? "registros" : "novo");
              carregar();
            }}
          />
        )}

        {tab === "motoristas" && isAdmin && <Motoristas />}

        {tab === "relatorios" && <Relatorios isAdmin={isAdmin} />}
      </main>

      {mostrarSenha && <TrocarSenha onFechar={() => setMostrarSenha(false)} />}
    </div>
  );
}

function TrocarSenha({ onFechar }: { onFechar: () => void }) {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErro(null);
    setSalvando(true);
    try {
      await api.trocarSenha(atual, nova);
      setMsg("Senha alterada com sucesso.");
      setAtual("");
      setNova("");
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Erro ao trocar a senha.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="modal-fundo" onClick={onFechar}>
      <form className="modal hud-panel" onClick={(e) => e.stopPropagation()} onSubmit={salvar}>
        <h2>Trocar minha senha</h2>
        <label>
          Senha atual
          <input
            type="password"
            value={atual}
            onChange={(e) => setAtual(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <label>
          Nova senha (mínimo 8 caracteres)
          <input
            type="password"
            value={nova}
            onChange={(e) => setNova(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
        {msg && <div className="alert info">✅ {msg}</div>}
        {erro && <div className="alert error">{erro}</div>}
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <button className="btn primary" disabled={salvando}>
            {salvando ? "Salvando…" : "Salvar"}
          </button>
          <button type="button" className="btn ghost" onClick={onFechar}>
            Fechar
          </button>
        </div>
      </form>
    </div>
  );
}

function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type DiaGrafico = { dia: string; total: number };

function buildGrafico(registros: Registro[]): { dias: DiaGrafico[]; max: number } {
  const dias: DiaGrafico[] = [];
  const porDia = new Map<string, number>();
  for (const r of registros) {
    porDia.set(r.data, (porDia.get(r.data) || 0) + 1);
  }
  const hoje = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(hoje);
    d.setDate(hoje.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    dias.push({ dia: iso, total: porDia.get(iso) || 0 });
  }
  const max = Math.max(1, ...dias.map((d) => d.total));
  return { dias, max };
}

function fmtDataCurta(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}