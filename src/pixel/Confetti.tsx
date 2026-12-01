import { useEffect, useRef } from 'react';

const COLORS = ['#b6ff3b', '#ff5fa2', '#3ddcff', '#ffd23f', '#ff8a3d', '#a77bff', '#ffffff'];
const SCALE = 4; // each canvas pixel becomes a 4x4 screen pixel

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  phase: number;
  spin: number;
  color: string;
}

/** Real pixel confetti: drawn on a low-res canvas and scaled up without smoothing. */
export function Confetti({ bursts = 3, duration = 5200 }: { bursts?: number; duration?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const resize = () => {
      canvas.width = Math.ceil(window.innerWidth / SCALE);
      canvas.height = Math.ceil(window.innerHeight / SCALE);
    };
    resize();
    window.addEventListener('resize', resize);

    const bits: Bit[] = [];
    const spawn = (originX: number) => {
      for (let i = 0; i < 70; i++) {
        bits.push({
          x: originX,
          y: canvas.height * 0.55,
          vx: (Math.random() - 0.5) * 2.6,
          vy: -2.2 - Math.random() * 2.6,
          w: Math.random() < 0.3 ? 2 : 1,
          phase: Math.random() * Math.PI * 2,
          spin: 0.1 + Math.random() * 0.25,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
        });
      }
    };
    const timers: number[] = [];
    for (let b = 0; b < bursts; b++) {
      timers.push(window.setTimeout(() => spawn(canvas.width * (0.2 + 0.6 * Math.random())), b * 450));
    }
    // a gentle rain from the top as well
    for (let i = 0; i < 80; i++) {
      bits.push({
        x: Math.random() * canvas.width,
        y: -Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: 0.3 + Math.random() * 0.4,
        w: 1,
        phase: Math.random() * 6,
        spin: 0.15,
        color: COLORS[i % COLORS.length],
      });
    }

    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const t = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const b of bits) {
        b.vy = Math.min(b.vy + 0.06, 0.9);
        b.vx *= 0.985;
        b.phase += b.spin;
        b.x += b.vx + Math.sin(b.phase) * 0.15;
        b.y += b.vy;
        // flutter: alternate between a full square and a thin sliver
        const flip = Math.sin(b.phase) > 0;
        ctx.fillStyle = b.color;
        ctx.fillRect(Math.round(b.x), Math.round(b.y), flip ? b.w + 1 : 1, flip ? 1 : b.w + 1);
      }
      if (t < duration) raf = requestAnimationFrame(loop);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', resize);
    };
  }, [bursts, duration]);

  return <canvas ref={ref} className="confetti" aria-hidden />;
}
