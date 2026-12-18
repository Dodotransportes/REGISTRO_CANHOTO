import { useEffect, useState } from "react";
import { api, getToken } from "../api";

// Exibe uma foto privada do R2 buscada com o token de sessão.
export default function Foto({ fotoKey, label }: { fotoKey: string | null; label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!fotoKey) return;
    let objectUrl: string | null = null;
    let alive = true;

    (async () => {
      try {
        const res = await fetch(api.fotoUrl(fotoKey), {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        if (!res.ok) throw new Error();
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (alive) setUrl(objectUrl);
      } catch {
        if (alive) setMissing(true);
      }
    })();

    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fotoKey]);

  if (!fotoKey || missing) {
    return <div className="foto foto-empty">{label}<span>sem foto</span></div>;
  }

  return (
    <a className="foto" href={url || api.fotoUrl(fotoKey)} target="_blank" rel="noreferrer">
      {url ? <img src={url} alt={label} /> : <span>carregando…</span>}
      <em>{label}</em>
    </a>
  );
}