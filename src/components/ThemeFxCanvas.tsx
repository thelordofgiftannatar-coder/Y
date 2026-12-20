import { useEffect, useRef, useState } from 'react';
import type { GifBgOptions } from '../types/gallery';

interface ThemeFxCanvasProps {
  fxKind?: 'sea' | 'stars' | 'rainred' | 'rain' | 'hallo';
  showGifBg: boolean;
  gifBgBlob: Blob | null;
  gifOptions: GifBgOptions;
}

interface Particle {
  x: number;
  y: number;
  v: number;
  s: number;
}

export function ThemeFxCanvas({ fxKind, showGifBg, gifBgBlob, gifOptions }: ThemeFxCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string>('');

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--fit', gifOptions.fit);
    root.setProperty('--blur', `${gifOptions.blur}px`);
    root.setProperty('--sc', gifOptions.blur > 0 ? '1.08' : '1');
    root.setProperty('--dim', String(gifOptions.dim / 100));
  }, [gifOptions]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fxKind || prefersReduced) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let W = (canvas.width = window.innerWidth);
    let H = (canvas.height = window.innerHeight);
    let particles: Particle[] = [];
    let shootingStar: { x: number; y: number; l: number } | null = null;
    let rafId = 0;

    const initParticles = () => {
      particles = [];
      const count =
        fxKind === 'stars'
          ? Math.round((W * H) / 6500)
          : fxKind === 'sea'
            ? 16
            : fxKind === 'hallo'
              ? 9
              : Math.round(W / 5);
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          v: Math.random(),
          s: Math.random(),
        });
      }
    };

    const handleResize = () => {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
      initParticles();
    };

    initParticles();
    window.addEventListener('resize', handleResize);

    const loop = (t: number) => {
      ctx.clearRect(0, 0, W, H);

      if (fxKind === 'rain' || fxKind === 'rainred') {
        ctx.strokeStyle = fxKind === 'rain' ? 'rgba(170,200,230,.35)' : 'rgba(255,255,255,.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const p of particles) {
          const l = 10 + p.v * 18;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - l * 0.15, p.y + l);
          p.y += 8 + p.v * 14;
          p.x -= 1.2;
          if (p.y > H) {
            p.y = -20;
            p.x = Math.random() * W + 40;
          }
        }
        ctx.stroke();

        if (fxKind === 'rainred') {
          ctx.fillStyle = `rgba(190,20,30,${0.04 + 0.05 * (Math.sin(t / 2200) * 0.5 + 0.5)})`;
          ctx.fillRect(0, 0, W, H);
        }
        if (Math.random() < 0.0015) {
          ctx.fillStyle = 'rgba(255,255,255,.12)';
          ctx.fillRect(0, 0, W, H);
        }
      } else if (fxKind === 'stars') {
        for (const p of particles) {
          const a = 0.3 + 0.7 * Math.abs(Math.sin((t / 900) * (0.3 + p.v) + p.s * 9));
          const z = p.s > 0.9 ? 2.2 : 1.2;
          ctx.fillStyle = `rgba(255,255,255,${a})`;
          ctx.fillRect(p.x, p.y, z, z);
        }
        if (!shootingStar && Math.random() < 0.005) {
          shootingStar = { x: Math.random() * W * 0.8, y: Math.random() * H * 0.35, l: 0 };
        }
        if (shootingStar) {
          shootingStar.l++;
          const x = shootingStar.x + shootingStar.l * 9;
          const y = shootingStar.y + shootingStar.l * 4;
          ctx.strokeStyle = 'rgba(255,255,255,.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 60, y - 26);
          ctx.stroke();
          if (shootingStar.l > 40) shootingStar = null;
        }
      } else if (fxKind === 'sea') {
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = `rgba(80,200,230,${0.1 + k * 0.05})`;
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 8) {
            ctx.lineTo(x, H * (0.86 - k * 0.04) + Math.sin(x / 90 + t / (900 - k * 150) + k) * 14);
          }
          ctx.lineTo(W, H);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(200,240,255,.35)';
        for (const p of particles) {
          p.y -= 0.3 + p.v;
          p.x += Math.sin(t / 700 + p.s * 9) * 0.3;
          if (p.y < -10) {
            p.y = H + 10;
            p.x = Math.random() * W;
          }
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2 + p.s * 5, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (fxKind === 'hallo') {
        ctx.fillStyle = 'rgba(255,170,60,.2)';
        ctx.beginPath();
        ctx.arc(W * 0.82, H * 0.12, Math.min(W, H) * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.75;
        for (const p of particles) {
          const isGhost = p.v > 0.75;
          ctx.font = `${22 + p.s * 14}px serif`;
          if (isGhost) {
            p.y -= 0.4 + p.s * 0.4;
            p.x += Math.sin(t / 900 + p.s * 9) * 0.5;
            if (p.y < -40) {
              p.y = H + 40;
              p.x = Math.random() * W;
            }
          } else {
            p.x += 1 + p.v * 2;
            p.y += Math.sin(t / 400 + p.s * 9) * 0.8;
            if (p.x > W + 40) {
              p.x = -40;
              p.y = Math.random() * H * 0.7;
            }
          }
          ctx.fillText(isGhost ? '👻' : '🦇', p.x, p.y);
        }
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [fxKind]);

  useEffect(() => {
    if (!gifBgBlob) {
      setMediaUrl('');
      return;
    }
    const url = URL.createObjectURL(gifBgBlob);
    setMediaUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [gifBgBlob]);

  const isVideo = gifBgBlob ? /^video/i.test(gifBgBlob.type) : false;

  return (
    <>
      {showGifBg && gifBgBlob && mediaUrl && (
        <div
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black"
          aria-hidden="true"
        >
          {isVideo ? (
            <video
              src={mediaUrl}
              muted
              loop
              autoPlay
              playsInline
              className="block h-full w-full"
              style={{
                objectFit: gifOptions.fit,
                filter: `blur(${gifOptions.blur}px)`,
                transform: `scale(${gifOptions.blur > 0 ? 1.08 : 1}) translateZ(0)`,
              }}
            />
          ) : (
            <img
              src={mediaUrl}
              alt=""
              className="block h-full w-full"
              style={{
                objectFit: gifOptions.fit,
                filter: `blur(${gifOptions.blur}px)`,
                transform: `scale(${gifOptions.blur > 0 ? 1.08 : 1}) translateZ(0)`,
              }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `rgba(0,0,0,${gifOptions.dim / 100})` }}
          />
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
        aria-hidden="true"
      />
    </>
  );
}
