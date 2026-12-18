import { useCallback, useEffect, useState } from "react";
import { api, getToken, ApiError } from "../api";
import type { Relatorio, RelatorioLinha } from "../types";

function mesAtual(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function fmtData(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export default function Relatorios({ isAdmin }: { isAdmin: boolean }) {
  const [mes, setMes] = useState(mesAtual());
  const [rel, setRel] = useState<Relatorio | null>(null);
  const [loading, setLoading] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async (m: string) => {
    setLoading(true);
    setErro(null);
    try {
      const r = await api.relatorio(m);
      setRel(r);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Erro ao carregar relatório.");
      setRel(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar(mes);
  }, [mes, carregar]);

  // Envia os dados do registro pelo WhatsApp — o responsável escolhe o contato.
  // Ao abrir o WhatsApp, o registro é marcado como "Enviado".
  async function enviarWhatsapp(r: RelatorioLinha) {
    const msg = [
      "*Dodô Transportes Refrigerados — Registro de canhoto*",
      `📅 Data: ${fmtData(r.data)} às ${r.hora}`,
      `👤 Responsável: ${r.motorista_nome}`,
      `🚚 Placa: ${r.placa_veiculo}`,
      r.numero_nfe ? `📄 NF nº: ${r.numero_nfe}` : null,
      r.tem_ocorrencia === 1 ? `⚠ Ocorrência: ${r.ocorrencia || "registrada"}` : "✅ Sem ocorrência",
      "",
      "_Enviado pelo app de registro de canhotos_"
    ]
      .filter(Boolean)
      .join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    // marca como enviado (não bloqueia se falhar)
    try {
      await api.marcarEnviadoWhatsapp(r.id, true);
      setRel((prev) =>
        prev
          ? {
              ...prev,
              resumo: { ...prev.resumo, enviadosWhatsapp: prev.resumo.enviadosWhatsapp + (r.enviado_whatsapp === 1 ? 0 : 1) },
              registros: prev.registros.map((x) =>
                x.id === r.id ? { ...x, enviado_whatsapp: 1 } : x
              ),
            }
          : prev
      );
    } catch {
      /* status é conveniência; não interrompe o envio */
    }
  }

  async function excluir(r: RelatorioLinha) {
    if (!confirm(`Excluir o registro de ${r.placa_veiculo} (${fmtData(r.data)})?`)) return;
    try {
      await api.excluirRegistro(r.id);
      carregar(mes);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Erro ao excluir.");
    }
  }

  function baixarCsv() {
    if (!rel) return;
    const linhas = [
      "Data;Hora;Responsável;Placa;NF-e;Canhoto;Ocorrência;Descrição da ocorrência;Enviado WhatsApp",
      ...rel.registros.map((r) =>
        [
          fmtData(r.data),
          r.hora,
          r.motorista_nome,
          r.placa_veiculo,
          r.numero_nfe || "",
          r.foto_canhoto_key ? "Sim" : "Não",
          r.tem_ocorrencia === 1 ? "Sim" : "Não",
          r.ocorrencia || "",
          r.enviado_whatsapp === 1 ? "Sim" : "Não"
        ].join(";")
      )
    ];
    const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-canhotos-${rel.resumo.mes}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function baixarPdf() {
    if (!rel || rel.registros.length === 0) return;
    setGerandoPdf(true);
    setErro(null);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const token = getToken();

      // Página de resumo
      doc.setFontSize(18);
      doc.text("Dodô Transportes Refrigerados", 105, 20, { align: "center" });
      doc.setFontSize(13);
      doc.text(`Relatório mensal — ${rel.resumo.mes.split("-")[1]}/${rel.resumo.mes.split("-")[0]}`, 105, 30, {
        align: "center"
      });
      doc.setFontSize(11);
      const resumo = [
        `Total de registros: ${rel.resumo.total}`,
        `Registros com canhoto: ${rel.resumo.comCanhoto}`,
        `Registros com ocorrência: ${rel.resumo.comOcorrencia}`,
        `Motoristas distintos: ${rel.resumo.motoristas}`
      ];
      resumo.forEach((l, i) => doc.text(l, 25, 45 + i * 8));

      // Lista de registros
      let y = 85;
      doc.setFontSize(9);
      for (const r of rel.registros) {
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
        doc.text(
          `${fmtData(r.data)} ${r.hora} — ${r.motorista_nome} — ${r.placa_veiculo}${r.numero_nfe ? ` — NF ${r.numero_nfe}` : ""}${r.tem_ocorrencia === 1 ? ` — OCORRÊNCIA: ${r.ocorrencia || "registrada"}` : ""}${r.enviado_whatsapp === 1 ? " — Enviado WhatsApp ✓" : ""}`,
          15,
          y
        );
        y += 6;
      }

      // Uma página por foto de canhoto
      for (const r of rel.registros) {
        if (!r.foto_canhoto_key) continue;
        try {
          const res = await fetch(api.fotoUrl(r.foto_canhoto_key), {
            headers: token ? { Authorization: `Bearer ${token}` } : {}
          });
          if (!res.ok) continue;
          const blob = await res.blob();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(fr.result as string);
            fr.onerror = reject;
            fr.readAsDataURL(blob);
          });

          doc.addPage();
          doc.setFontSize(11);
          doc.text(
            `Canhoto — ${fmtData(r.data)} ${r.hora} — ${r.motorista_nome} — ${r.placa_veiculo}`,
            105,
            15,
            { align: "center" }
          );
          if (r.tem_ocorrencia === 1) doc.text(`Ocorrência: ${r.ocorrencia || "registrada"}`, 105, 22, { align: "center" });

          // Encaixa a imagem mantendo proporção
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = reject;
            im.src = dataUrl;
          });
          const maxW = 170;
          const maxH = 245;
          const scale = Math.min(maxW / img.width, maxH / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          doc.addImage(dataUrl, "JPEG", (210 - w) / 2, r.ocorrencia ? 30 : 25, w, h);
        } catch {
          /* pula fotos que falharem */
        }
      }

      doc.save(`relatorio-canhotos-${rel.resumo.mes}.pdf`);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Erro ao gerar PDF.");
    } finally {
      setGerandoPdf(false);
    }
  }

  return (
    <section className="card report-card">
      <div className="card-header">
        <h2>Relatórios</h2>
        <input
          type="month"
          value={mes}
          onChange={(e) => setMes(e.target.value)}
          aria-label="Mês do relatório"
        />
      </div>

      {erro && <div className="alert error">{erro}</div>}
      {loading && <p className="muted">Carregando…</p>}

      {rel && !loading && (
        <>
          <div className="resumo-grid">
            <div className="resumo-item">
              <strong>{rel.resumo.total}</strong>
              <span>registros</span>
            </div>
            <div className="resumo-item">
              <strong>{rel.resumo.comCanhoto}</strong>
              <span>com canhoto</span>
            </div>
            <div className="resumo-item">
              <strong>{rel.resumo.comOcorrencia}</strong>
              <span>com ocorrência</span>
            </div>
            <div className="resumo-item">
              <strong>{rel.resumo.enviadosWhatsapp}</strong>
              <span>enviados WhatsApp</span>
            </div>
            <div className="resumo-item">
              <strong>{rel.resumo.motoristas}</strong>
              <span>responsáveis</span>
            </div>
          </div>

          <div className="row" style={{ gap: 8, marginBottom: 12 }}>
            <button className="btn ghost small" onClick={baixarCsv} disabled={rel.registros.length === 0}>
              ⬇ Exportar CSV
            </button>
            <button
              className="btn primary small"
              onClick={baixarPdf}
              disabled={rel.registros.length === 0 || gerandoPdf}
            >
              {gerandoPdf ? "Gerando PDF…" : "📄 Gerar PDF com fotos de canhoto"}
            </button>
          </div>

          {rel.registros.length === 0 ? (
            <p className="muted">Nenhum registro neste mês.</p>
          ) : (
            <div className="tabela-wrap">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Data</th>
                    {isAdmin && <th>Responsável</th>}
                    <th>Placa</th>
                    <th>NF-e</th>
                    <th>Canhoto</th>
                    <th>Ocorrência</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {rel.registros.map((r) => (
                    <tr key={r.id} className={r.tem_ocorrencia === 1 ? "com-ocorrencia" : ""}>
                      <td>{fmtData(r.data)} {r.hora}</td>
                      {isAdmin && <td>{r.motorista_nome}</td>}
                      <td>{r.placa_veiculo}</td>
                      <td>{r.numero_nfe || "—"}</td>
                      <td>{r.foto_canhoto_key ? "✓" : "—"}</td>
                      <td>{r.tem_ocorrencia === 1 ? `⚠ ${r.ocorrencia || "sim"}` : "—"}</td>
                      <td>
                        <div className="acoes">
                          {r.enviado_whatsapp === 1 ? (
                            <span className="badge enviado" title="Registro enviado via WhatsApp">
                              ✓ Enviado
                            </span>
                          ) : (
                            <button
                              className="btn whats"
                              onClick={() => enviarWhatsapp(r)}
                              title="Enviar pelo WhatsApp"
                            >
                              📲 Enviar
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              className="btn ghost danger"
                              onClick={() => excluir(r)}
                              title="Excluir registro"
                            >
                              🗑
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}