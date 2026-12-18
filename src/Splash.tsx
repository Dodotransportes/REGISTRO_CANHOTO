import { useEffect, useRef, useState } from "react";

// Abertura do app: a logo surge como uma brisa — partículas finas de vento
// varrem a tela e a logo vai aparecendo suavemente no centro. Sem veículo,
// sem pixelação. Respeita prefers-reduced-motion (logo estática).
export default function Splash({
  theme,
  onDone
}: {
  theme: "dark" | "light";
  onDone: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.src = theme === "dark" ? "/logo-dark.png" : "/logo-light.png";

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const DURATION = 2400; // tempo total da brisa
    const FADE = 500; // fade de saída
    let raf = 0;
    let start = 0;
    let done = false;

    // Rede de segurança: se a aba ficar em segundo plano (rAF pausa),
    // a abertura é concluída pelo timer mesmo assim.
    const safety = window.setTimeout(() => {
      if (!done) {
        done = true;
        setLeaving(true);
        window.setTimeout(onDone, FADE);
      }
    }, DURATION + FADE + 800);

    img.onload = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      canvas.width = vw * dpr;
      canvas.height = vh * dpr;

      const lw = Math.min(vw * 0.7, 420);
      const lh = (lw * img.height) / img.width;
      const lx = (vw - lw) / 2;
      const ly = (vh - lh) / 2 - vh * 0.03;

      // partículas finas de brisa (ventilando da esquerda para a direita)
      const COUNT = 140;
      const parts = Array.from({ length: COUNT }, () => ({
        x: Math.random() * vw * 0.3 - vw * 0.2,
        y: Math.random() * vh,
        speed: 1.6 + Math.random() * 2.6,
        size: 0.6 + Math.random() * 1.6,
        wave: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.5
      }));

      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(safety);
        setLeaving(true);
        window.setTimeout(onDone, FADE);
      };

      if (reduced) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.drawImage(img, lx, ly, lw, lh);
        finish();
        return;
      }

      const frame = (t: number) => {
        if (!start) start = t;
        const el = t - start;
        const p = Math.min(1, el / DURATION);
        // suavização da revelação
        const reveal = p * p * (3 - 2 * p);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, vw, vh);

        // ---- logo mesclada ao fundo: revelada por máscara suave (sem "quadrado") ----
        // a logo é desenhada com sua transparência original; a frente da brisa
        // apaga suavemente a parte ainda não revelada (destination-out), então
        // nunca aparece um retângulo — só os traços da logo sobre o fundo.
        const edge = lx - lw * 0.15 + (lw * 1.3) * reveal;
        const soft = lw * 0.28; // zona de transição da brisa
        ctx.drawImage(img, 0, 0, img.width, img.height, lx, ly, lw, lh);
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        const erase = ctx.createLinearGradient(edge - soft, 0, edge, 0);
        erase.addColorStop(0, "rgba(0,0,0,0)");
        erase.addColorStop(1, "rgba(0,0,0,1)");
        ctx.fillStyle = erase;
        ctx.fillRect(edge, ly, vw - edge, lh);
        ctx.restore();

        // brilho sutil na frente da brisa
        if (p < 0.97) {
          const glow = ctx.createLinearGradient(edge - soft, 0, edge + 6, 0);
          glow.addColorStop(0, "rgba(90,209,255,0)");
          glow.addColorStop(1, "rgba(90,209,255,0.12)");
          ctx.fillStyle = glow;
          ctx.fillRect(edge - soft, ly, soft + 6, lh);
        }

        // ---- partículas finas da brisa ----
        for (const pt of parts) {
          pt.x += pt.speed;
          pt.y += Math.sin(el * 0.002 + pt.wave) * 0.35;
          if (pt.x > vw + 20) {
            pt.x = -20;
            pt.y = Math.random() * vh;
          }
          const a = pt.alpha * (0.5 + 0.5 * Math.sin(el * 0.003 + pt.wave));
          ctx.fillStyle =
            theme === "dark"
              ? `rgba(150,220,255,${a})`
              : `rgba(2,132,199,${a * 0.7})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }

        if (el >= DURATION + 250) {
          finish();
          return;
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(safety);
    };
  }, [theme, onDone]);

  return (
    <div className={"splash" + (leaving ? " splash-out" : "")} aria-hidden="true">
      <canvas ref={canvasRef} />
      <div className="splash-brand">
        <span>DODÔ</span> TRANSPORTES REFRIGERADOS
      </div>
    </div>
  );
}