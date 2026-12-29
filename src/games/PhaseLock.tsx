import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Disc3, Flame, Heart, RotateCcw } from 'lucide-react';
import { labAudio } from '../lib/audio';
import type { Lang } from '../lib/storage';

interface PhaseLockProps {
  lang: Lang;
  onReportScore: (score: number, dopamine: number) => void;
}

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface PulseRing {
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

const LAYER_COLORS = ['#00f0ff', '#38bdf8', '#a855f7', '#e879f9', '#ff2a85', '#ffb800'];

export const PhaseLock: React.FC<PhaseLockProps> = ({ lang, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [score, setScore] = useState(0);
  const [octave, setOctave] = useState(1);
  const [layer, setLayer] = useState(0); // 0..5
  const [combo, setCombo] = useState(0);
  const [stability, setStability] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const [callout, setCallout] = useState<{ text: string; color: string; sub?: string } | null>(null);

  const simRef = useRef({
    angle: -Math.PI * 0.5 + 1.8, // Active node angle
    speed: 2.35,
    dir: 1,
    targetAngle: -Math.PI / 2,
    layer: 0,
    octave: 1,
    combo: 0,
    score: 0,
    stability: 3,
    gameOver: false,
    lockedRot: 0,
    shake: 0,
    flash: 0,
    flashColor: '#00f0ff',
    shards: [] as Shard[],
    pulses: [] as PulseRing[],
    tranceFever: 0,
  });

  const emitShards = (radius: number, color: string, count: number) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 240;
      const life = 0.4 + Math.random() * 0.45;
      s.shards.push({
        x: Math.cos(a) * radius,
        y: Math.sin(a) * radius,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        size: 2.2 + Math.random() * 3,
        life,
        maxLife: life,
      });
    }
  };

  const attemptLock = useCallback(() => {
    const s = simRef.current;
    if (s.gameOver) return;
    labAudio.unlock();

    // Smallest signed angular distance to targetAngle
    let diff = s.angle - s.targetAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const absDeg = Math.abs((diff * 180) / Math.PI);

    const perfectWindow = 13;
    const goodWindow = 27;

    if (absDeg <= goodWindow) {
      const isPerfect = absDeg <= perfectWindow;
      const nextCombo = s.combo + 1;
      const mult = 1 + Math.min(12, Math.floor(nextCombo / 3) * 0.5);
      const pts = Math.round((isPerfect ? 320 : 160) * mult * (1 + (s.octave - 1) * 0.4));
      const color = LAYER_COLORS[s.layer % LAYER_COLORS.length];

      s.combo = nextCombo;
      s.score += pts;
      s.tranceFever = Math.min(1, s.tranceFever + (isPerfect ? 0.22 : 0.1));
      s.shake = isPerfect ? 9 : 4;
      s.flash = isPerfect ? 0.25 : 0.12;
      s.flashColor = color;

      const curRadius = 62 + s.layer * 28;
      s.pulses.push({ radius: curRadius, maxRadius: curRadius + 150, color, life: 0.45, maxLife: 0.45 });
      emitShards(curRadius, color, isPerfect ? 26 : 12);
      labAudio.playPhaseChord(s.layer, isPerfect);

      const nextLayer = s.layer + 1;
      if (nextLayer >= 6) {
        // HARMONIC SHATTER — 6/6 Mandala Resolution!
        const shatterBonus = Math.round(1800 * mult * s.octave);
        s.score += shatterBonus;
        s.layer = 0;
        s.octave += 1;
        s.stability = Math.min(3, s.stability + 1);
        s.shake = 18;
        s.flash = 0.45;
        s.flashColor = '#ffb800';
        emitShards(180, '#ffb800', 65);
        emitShards(120, '#00f0ff', 45);
        s.pulses.push({ radius: 30, maxRadius: 380, color: '#ffb800', life: 0.7, maxLife: 0.7 });
        labAudio.playPhaseShatter();

        setCallout({
          text: lang === 'ko' ? `★ 공명 대폭발! +${shatterBonus.toLocaleString()}` : `★ HARMONIC SHATTER! +${shatterBonus.toLocaleString()}`,
          sub: lang === 'ko' ? `옥타브 ${s.octave} 진입 · 위상 가속!` : `OCTAVE ${s.octave} · HYPER ENTRAINMENT!`,
          color: '#ffb800',
        });
      } else {
        s.layer = nextLayer;
        setCallout({
          text: isPerfect
            ? lang === 'ko' ? `완벽 공명! +${pts.toLocaleString()}` : `PERFECT LOCK! +${pts.toLocaleString()}`
            : lang === 'ko' ? `위상 동기화 +${pts.toLocaleString()}` : `SYNCED +${pts.toLocaleString()}`,
          sub: `${absDeg.toFixed(1)}°`,
          color,
        });
      }

      // Alternate direction & smoothly ramp tempo for hypnotic polyrhythm
      s.dir *= -1;
      s.speed = 2.25 + s.octave * 0.42 + s.layer * 0.24;
      s.targetAngle = (Math.random() - 0.5) * Math.PI * 1.4 - Math.PI / 2;
      s.angle = s.targetAngle + Math.PI * 0.85 * -s.dir;

      setScore(s.score);
      setCombo(s.combo);
      setLayer(s.layer);
      setOctave(s.octave);
      setStability(s.stability);
      onReportScore(s.score, isPerfect ? 28 : 14);
    } else {
      // Missed phase window
      s.combo = 0;
      s.tranceFever = Math.max(0, s.tranceFever - 0.4);
      s.stability -= 1;
      s.shake = 14;
      s.flash = 0.3;
      s.flashColor = '#ff2a85';
      labAudio.playMiss();

      setCombo(0);
      setStability(s.stability);
      setCallout({
        text: lang === 'ko' ? '위상 이탈! (DESYNC)' : 'PHASE DESYNC!',
        sub: `${absDeg.toFixed(0)}° off`,
        color: '#ff2a85',
      });

      if (s.stability <= 0) {
        s.gameOver = true;
        labAudio.stopPhaseDrone();
        setGameOver(true);
        onReportScore(s.score, 15);
      }
    }
  }, [lang, onReportScore]);

  const restart = () => {
    labAudio.playUi(true);
    const s = simRef.current;
    s.angle = Math.PI * 0.5;
    s.speed = 2.35;
    s.dir = 1;
    s.targetAngle = -Math.PI / 2;
    s.layer = 0;
    s.octave = 1;
    s.combo = 0;
    s.score = 0;
    s.stability = 3;
    s.gameOver = false;
    s.tranceFever = 0;
    s.shards = [];
    s.pulses = [];
    setScore(0);
    setOctave(1);
    setLayer(0);
    setCombo(0);
    setStability(3);
    setGameOver(false);
    setCallout(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        attemptLock();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      labAudio.stopPhaseDrone();
    };
  }, [attemptLock]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = simRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      if (!s.gameOver) {
        s.angle += s.speed * s.dir * dt;
        s.lockedRot += dt * (0.45 + s.tranceFever * 1.1);

        let diff = s.angle - s.targetAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const detune = Math.min(1, Math.abs(diff) / Math.PI);
        labAudio.updatePhaseDrone(detune);
      }

      s.shake = Math.max(0, s.shake - dt * 28);
      s.flash = Math.max(0, s.flash - dt * 1.6);

      for (let i = s.shards.length - 1; i >= 0; i--) {
        const sh = s.shards[i];
        sh.life -= dt;
        if (sh.life <= 0) {
          s.shards.splice(i, 1);
          continue;
        }
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vx *= 0.94;
        sh.vy *= 0.94;
      }

      for (let i = s.pulses.length - 1; i >= 0; i--) {
        const p = s.pulses[i];
        p.life -= dt;
        if (p.life <= 0) {
          s.pulses.splice(i, 1);
          continue;
        }
        const t = 1 - p.life / p.maxLife;
        p.radius = p.radius + (p.maxRadius - p.radius) * Math.min(1, dt * 8 + t * 0.05);
      }

      // Render
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#05060c';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5 + (Math.random() - 0.5) * s.shake;
      const cy = h * 0.5 + (Math.random() - 0.5) * s.shake;
      const scaleFit = Math.min(1, Math.min(w, h) / 540);

      // Aurora fever backdrop
      if (s.tranceFever > 0.2) {
        const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, 340 * scaleFit);
        g.addColorStop(0, `rgba(168,85,247,${0.22 * s.tranceFever})`);
        g.addColorStop(0.55, `rgba(0,240,255,${0.12 * s.tranceFever})`);
        g.addColorStop(1, 'rgba(5,6,12,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scaleFit, scaleFit);

      // Expanding Resonance Pulses
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of s.pulses) {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.85;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Draw all 6 Concentric Rings
      for (let i = 0; i < 6; i++) {
        const r = 62 + i * 28;
        const col = LAYER_COLORS[i];
        const locked = i < s.layer;
        const active = i === s.layer;

        ctx.save();
        if (locked) {
          // Locked ring becomes a serene, spinning harmonic polygon!
          ctx.rotate(s.lockedRot * (i % 2 === 0 ? 1 : -1));
          ctx.strokeStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 16;
          ctx.lineWidth = 2.5;
          const sides = 6 + i * 2;
          ctx.beginPath();
          for (let k = 0; k <= sides; k++) {
            const a = (k / sides) * Math.PI * 2;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.stroke();
        } else if (active) {
          // Active ring trembles slightly when out-of-phase!
          let diff = s.angle - s.targetAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const tremor = (Math.abs(diff) / Math.PI) * 2.5;
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc((Math.random() - 0.5) * tremor, (Math.random() - 0.5) * tremor, r, 0, Math.PI * 2);
          ctx.stroke();

          // Target Resonance Gate Arc (Glowing Zone)
          const gateHalf = (22 * Math.PI) / 180;
          ctx.strokeStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 18;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, r, s.targetAngle - gateHalf, s.targetAngle + gateHalf);
          ctx.stroke();

          // Exact Center Sweet-Spot Tick
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(s.targetAngle) * (r - 11), Math.sin(s.targetAngle) * (r - 11));
          ctx.lineTo(Math.cos(s.targetAngle) * (r + 11), Math.sin(s.targetAngle) * (r + 11));
          ctx.stroke();

          // Orbiting Phase Node + Tail
          const nx = Math.cos(s.angle) * r;
          const ny = Math.sin(s.angle) * r;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.globalAlpha = 0.4;
          ctx.beginPath();
          ctx.arc(0, 0, r, s.angle - 0.35 * s.dir, s.angle, s.dir < 0);
          ctx.stroke();
          ctx.globalAlpha = 1;

          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = col;
          ctx.shadowBlur = 22;
          ctx.beginPath();
          ctx.arc(nx, ny, 9.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Center Harmonic Core
      ctx.fillStyle = LAYER_COLORS[s.layer % LAYER_COLORS.length];
      ctx.shadowColor = LAYER_COLORS[s.layer % LAYER_COLORS.length];
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + Math.sin(now * 0.008) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Shards
      ctx.globalCompositeOperation = 'lighter';
      for (const sh of s.shards) {
        ctx.globalAlpha = Math.max(0, sh.life / sh.maxLife);
        ctx.fillStyle = sh.color;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, sh.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (s.flash > 0.01) {
        ctx.fillStyle = s.flashColor;
        ctx.globalAlpha = s.flash;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden">
      <canvas
        ref={canvasRef}
        onMouseDown={attemptLock}
        onTouchStart={(e) => {
          e.preventDefault();
          attemptLock();
        }}
        className="absolute inset-0 w-full h-full cursor-pointer touch-none"
      />

      {/* Top HUD */}
      <div className="relative z-10 pointer-events-none px-4 pt-16 sm:pt-20 max-w-4xl w-full mx-auto">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10 backdrop-blur-md">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">
              OCTAVE {octave} · {lang === 'ko' ? '공명 레이어' : 'HARMONIC LAYER'}
            </div>
            <div className="font-mono-num font-black text-base sm:text-xl text-cyan-300">
              {layer} / 6
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10 backdrop-blur-md text-center">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">RESONANCE SCORE</div>
            <div className="font-mono-num font-black text-lg sm:text-2xl text-white">
              {score.toLocaleString()}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10 backdrop-blur-md flex flex-col items-end justify-center">
            <div className="flex items-center gap-1.5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-5 h-5 ${idx < stability ? 'text-fuchsia-400 fill-fuchsia-400/40' : 'text-slate-700'}`}
                />
              ))}
            </div>
            <div className="text-[11px] font-mono-num text-amber-300 mt-1 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" /> {combo} SYNC
            </div>
          </div>
        </div>
      </div>

      {/* Floating Callout */}
      {callout && !gameOver && (
        <div className="relative z-10 pointer-events-none mx-auto mt-2 px-5 py-2 rounded-2xl bg-slate-950/80 border border-white/15 backdrop-blur-md text-center animate-pop-in">
          <div className="font-display font-black text-base sm:text-lg" style={{ color: callout.color }}>
            {callout.text}
          </div>
          {callout.sub && <div className="text-[11px] text-slate-300">{callout.sub}</div>}
        </div>
      )}

      {/* Bottom Action Hint */}
      <div className="relative z-10 pb-6 px-4 flex flex-col items-center gap-2 pointer-events-none">
        <button
          onMouseDown={(e) => {
            e.stopPropagation();
            attemptLock();
          }}
          className="pointer-events-auto w-full max-w-xs py-3.5 rounded-2xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400 text-white font-display font-black tracking-wider shadow-[0_0_32px_rgba(168,85,247,0.45)] active:scale-95 transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <Disc3 className="w-5 h-5" />
          {lang === 'ko' ? '위상 동기화 [SPACE / 클릭]' : 'LOCK PHASE [SPACE / CLICK]'}
        </button>
        <p className="text-[11px] text-slate-400 text-center">
          {lang === 'ko'
            ? '빛나는 공명 게이트에 점이 닿는 순간 클릭해 불협화음을 화음으로 맞추세요 (6단 완성 시 대폭발!)'
            : 'Tap as the orb crosses the glowing gate to snap dissonance into pure chord harmony (6 locks = Shatter!)'}
        </p>
      </div>

      {/* Game Over */}
      {gameOver && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="max-w-md w-full rounded-3xl bg-slate-950 border border-fuchsia-500/50 p-6 text-center animate-pop-in">
            <h3 className="font-display text-3xl font-black text-fuchsia-400">
              {lang === 'ko' ? '위상 공명 종료' : 'RESONANCE BROKEN'}
            </h3>
            <p className="text-xs text-slate-400 mt-1">OCTAVE {octave}</p>
            <div className="my-5 p-4 rounded-2xl bg-slate-900 border border-white/10">
              <div className="text-[11px] text-slate-400">FINAL RESONANCE</div>
              <div className="font-mono-num text-3xl font-black text-white mt-1">
                {score.toLocaleString()}
              </div>
            </div>
            <button
              onClick={restart}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-950 font-display font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              {lang === 'ko' ? '다시 동기화' : 'RESYNC AGAIN'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
