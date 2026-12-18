import { useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import { fileToDataUrl } from "../image";
import type { User } from "../types";

type Props = {
  user: User;
  onSaved: () => void;
};

type PhotoSlot = {
  dataUrl: string;
  fileName: string;
};

export default function NovoRegistro({ user, onSaved }: Props) {
  const [placa, setPlaca] = useState("");
  const [numeroNfe, setNumeroNfe] = useState("");
  const [temOcorrencia, setTemOcorrencia] = useState(false);
  const [ocorrencia, setOcorrencia] = useState("");

  const [fotoObs, setFotoObs] = useState<PhotoSlot | null>(null);
  const [fotoCanhoto, setFotoCanhoto] = useState<PhotoSlot | null>(null);

  const [autoFillMsg, setAutoFillMsg] = useState<string | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoFields, setAutoFields] = useState<Set<string>>(new Set());

  const obsInput = useRef<HTMLInputElement>(null);
  const canhotoInput = useRef<HTMLInputElement>(null);

  async function handlePhoto(file: File | undefined, slot: "obs" | "canhoto"): Promise<void> {
    if (!file) return;
    setError(null);
    const dataUrl = await fileToDataUrl(file);
    const photo = { dataUrl, fileName: file.name };
    if (slot === "obs") setFotoObs(photo);
    else setFotoCanhoto(photo);

    // Preenchimento automático: lê a foto do canhoto assim que ela é capturada
    if (slot === "canhoto") await runOcr(dataUrl);
  }

  async function runOcr(image: string) {
    setOcrLoading(true);
    setAutoFillMsg(null);
    try {
      const res = await api.ocr(image);
      const f = res.fields || {};
      const filled: string[] = [];

      if (f.numero_nfe && !numeroNfe) { setNumeroNfe(f.numero_nfe); filled.push("Nº da NF"); }
      if (f.placa && !placa) { setPlaca(f.placa); filled.push("Placa"); }
      if (f.ocorrencia) {
        setTemOcorrencia(true);
        setOcorrencia(f.ocorrencia);
        filled.push("Ocorrência");
      }

      setAutoFields((prev) => new Set([...prev, ...filled]));
      setAutoFillMsg(
        filled.length
          ? `✅ Lido da foto: ${filled.join(", ")}. Confira antes de salvar.`
          : "Não encontrei dados legíveis na foto. Preencha manualmente."
      );
    } catch {
      setAutoFillMsg("Leitura automática indisponível. Preencha os campos manualmente.");
    } finally {
      setOcrLoading(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!fotoCanhoto) {
      setError("A foto do canhoto assinado é obrigatória.");
      return;
    }
    if (temOcorrencia && !ocorrencia.trim()) {
      setError("Descreva a ocorrência ou desmarque a opção.");
      return;
    }

    setSaving(true);
    try {
      // 1) Envia as fotos e guarda as chaves no armazenamento (R2)
      const [obsKey, canhotoKey] = await Promise.all([
        fotoObs ? api.uploadFoto(fotoObs.dataUrl).then((r) => r.key) : Promise.resolve(null),
        api.uploadFoto(fotoCanhoto.dataUrl).then((r) => r.key),
      ]);

      // 2) Cria o registro — responsável é sempre o usuário logado.
      //    Data e hora são gravadas automaticamente pelo servidor.
      await api.criarRegistro({
        motorista_nome: user.nome,
        placa_veiculo: placa.toUpperCase(),
        numero_nfe: numeroNfe || null,
        foto_obs_key: obsKey,
        foto_canhoto_key: canhotoKey,
        tem_ocorrencia: temOcorrencia ? 1 : 0,
        ocorrencia: temOcorrencia ? ocorrencia.trim() : null,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao salvar o registro.");
    } finally {
      setSaving(false);
    }
  }

  const auto = (field: string) => (autoFields.has(field) ? " auto" : "");

  return (
    <form className="form" onSubmit={submit}>
      <h2>Registrar canhoto assinado</h2>
      <p className="muted">
        Responsável: <b>{user.nome}</b> (usuário logado) · Data e hora são registradas
        automaticamente ao salvar.
      </p>

      <label>
        Placa do veículo *
        <input
          value={placa}
          onChange={(e) => setPlaca(e.target.value.toUpperCase())}
          placeholder="ABC1D23"
          maxLength={7}
          required
          className={auto("Placa")}
        />
      </label>

      <div className="fotos-grid">
        <div className="foto-slot">
          <div className="foto-label">Canhoto assinado *</div>
          {fotoCanhoto ? (
            <div className="foto-preview">
              <img src={fotoCanhoto.dataUrl} alt="Canhoto" />
              <button type="button" className="btn small danger" onClick={() => { setFotoCanhoto(null); canhotoInput.current!.value = ""; }}>
                Trocar
              </button>
            </div>
          ) : (
            <button type="button" className="btn capture" onClick={() => canhotoInput.current?.click()}>
              📷 Capturar canhoto
            </button>
          )}
          <input
            ref={canhotoInput}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => handlePhoto(e.target.files?.[0], "canhoto")}
          />
        </div>

        <div className="foto-slot">
          <div className="foto-label">Observações escritas (opcional)</div>
          <p className="foto-hint muted">
            Foto do verso da nota / anotações escritas à mão
          </p>
          {fotoObs ? (
            <div className="foto-preview">
              <img src={fotoObs.dataUrl} alt="Observações" />
              <button type="button" className="btn small danger" onClick={() => { setFotoObs(null); obsInput.current!.value = ""; }}>
                Trocar
              </button>
            </div>
          ) : (
            <button type="button" className="btn capture" onClick={() => obsInput.current?.click()}>
              📷 Capturar observações
            </button>
          )}
          <input
            ref={obsInput}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => handlePhoto(e.target.files?.[0], "obs")}
          />
        </div>
      </div>

      {ocrLoading && <div className="alert info">🤖 Lendo a foto do canhoto…</div>}
      {autoFillMsg && <div className="alert info">{autoFillMsg}</div>}

      <label>
        Nº da nota fiscal
        <input
          value={numeroNfe}
          onChange={(e) => setNumeroNfe(e.target.value)}
          className={auto("Nº da NF")}
          placeholder="preenchido da foto, se legível"
        />
      </label>

      <div className="check-row">
        <label className="check">
          <input
            type="checkbox"
            checked={temOcorrencia}
            onChange={(e) => {
              setTemOcorrencia(e.target.checked);
              if (!e.target.checked) setOcorrencia("");
            }}
          />
          <span>⚠ Houve ocorrência na entrega?</span>
        </label>
      </div>

      {temOcorrencia && (
        <label>
          Descreva a ocorrência
          <textarea
            value={ocorrencia}
            onChange={(e) => setOcorrencia(e.target.value)}
            rows={3}
            placeholder="ex.: mercadoria avariada, destinatário ausente, recusa de recebimento…"
            className={auto("Ocorrência")}
            required
          />
        </label>
      )}

      {error && <div className="alert error">{error}</div>}

      <button className="btn primary block" disabled={saving || ocrLoading}>
        {saving ? "Salvando…" : "Salvar registro"}
      </button>
    </form>
  );
}