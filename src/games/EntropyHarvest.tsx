import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, RotateCcw, Shield, Sparkles, Zap } from 'lucide-react';
import { labAudio } from '../lib/audio';
import type { Lang } from '../lib/storage';

interface EntropyHarvestProps {
  lang: Lang;
  onReportScore: (score: number, dopamine: number) => void;
}

interface LawMod {
  id: string;
  name: { ko: string; en: string };
  desc: { ko: string; en: string };
  color: string;
}

const LAW_MODS: LawMod[] = [
  {
    id: 'expCore',
    name: { ko: '지수 가속 코어', en: 'Exponential Core' },
    desc: { ko: '배율 상승 속도 +38% 가속', en: '+38% faster exponential multiplier ramp' },
    color: '#ffb800',
  },
  {
    id: 'radar',
    name: { ko: '붕괴 징후 스캐너', en: 'Precursor Scanner' },
    desc: { ko: '임계점 접근 경고 신호가 훨씬 선명하게 표시됨', en: 'Reveals instability precursors much earlier' },
    color: '#00f0ff',
  },
  {
    id: 'dilation',
    name: { ko: '임계 시간 감속', en: 'Time Dilation Lens' },
    desc: { ko: '붕괴 직전 20% 구간에서 반응 시간 +35% 확보', en: 'Slows collapse velocity near peak by 35%' },
    color: '#a855f7',
  },
  {
    id: 'razor',
    name: { ko: '칼날 탐욕 증폭', en: 'Razor Edge Greed' },
    desc: { ko: '임계 수확(80%+) 보너스 배율 +1.2x 추가', en: 'Boosts Razor Edge harvest bonus by +1.2x' },
    color: '#ff2a85',
  },
  {
    id: 'streak',
    name: { ko: '복리 연쇄 반응', en: 'Compound Streak' },
    desc: { ko: '연속 수확 성공마다 기본 수확량 +35% 복리 증가', en: '+35% compounding base yield per consecutive harvest' },
    color: '#34d399',
  },
  {
    id: 'rewind',
    name: { ko: '양자 역행 방패', en: 'Quantum Rewind' },
    desc: { ko: '붕괴 시 1회 자동 방어 및 50% 긴급 수확', en: 'Saves 1 meltdown & emergency-harvests 50%' },
    color: '#38bdf8',
  },
];

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export const EntropyHarvest: React.FC<EntropyHarvestProps> = ({ lang, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [sector, setSector] = useState(1);
  const [totalScore, setTotalScore] = useState(0);
  const [sectorBank, setSectorBank] = useState(0);
  const [quota, setQuota] = useState(600);
  const [shields, setShields] = useState(3);
  const [streak, setStreak] = useState(0);
  const [holding, setHolding] = useState(false);
  const [liveMult, setLiveMult] = useState(1.0);
  const [liveDanger, setLiveDanger] = useState(0);
  const [mods, setMods] = useState<Record<string, number>>({});
  const [modChoices, setModChoices] = useState<LawMod[] | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [feedback, setFeedback] = useState<{
    title: string;
    detail: string;
    color: string;
  } | null>(null);

  // Mutable simulation state inside ref for locked 60fps canvas animation
  const simRef = useRef({
    holding: false,
    chargeTime: 0,
    collapseTime: 3.2,
    mult: 1.0,
    danger: 0,
    shake: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    pulseBeatTimer: 0,
    ringAngle: 0,
    sparks: [] as Spark[],
    mods: {} as Record<string, number>,
    streak: 0,
    sector: 1,
    sectorBank: 0,
    quota: 600,
    shields: 3,
    totalScore: 0,
    gameOver: false,
    modModalOpen: false,
  });

  simRef.current.mods = mods;
  simRef.current.streak = streak;
  simRef.current.sector = sector;
  simRef.current.sectorBank = sectorBank;
  simRef.current.quota = quota;
  simRef.current.shields = shields;
  simRef.current.totalScore = totalScore;
  simRef.current.gameOver = gameOver;
  simRef.current.modModalOpen = modChoices !== null;

  const rollCollapseTime = () => {
    // Rich tension curve between 1.6s and 5.2s
    const u = Math.random();
    return 1.65 + Math.pow(u, 0.85) * 3.55;
  };

  const spawnBurst = (count: number, color: string, speed: number) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      const life = 0.35 + Math.random() * 0.45;
      s.sparks.push({
        x: 0,
        y: 0,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        color,
        size: 2 + Math.random() * 3.5,
      });
    }
  };

  const startCharge = useCallback(() => {
    const s = simRef.current;
    if (s.gameOver || s.modModalOpen || s.holding) return;
    labAudio.unlock();
    s.holding = true;
    s.chargeTime = 0;
    s.collapseTime = rollCollapseTime();
    s.mult = 1.0;
    s.danger = 0;
    s.pulseBeatTimer = 0;
    setHolding(true);
    setLiveMult(1.0);
    setLiveDanger(0);
    setFeedback(null);
  }, []);

  const triggerModDraft = useCallback(() => {
    const shuffled = [...LAW_MODS].sort(() => Math.random() - 0.5).slice(0, 3);
    setModChoices(shuffled);
  }, []);

  const releaseHarvest = useCallback(() => {
    const s = simRef.current;
    if (!s.holding) return;
    s.holding = false;
    setHolding(false);

    const progress = s.chargeTime / s.collapseTime;
    const razorBonus = progress >= 0.78 ? 2.2 + (s.mods.razor ?? 0) * 1.2 : 1.0;
    const isRazor = progress >= 0.78;
    const streakMult = 1 + s.streak * (0.2 + (s.mods.streak ?? 0) * 0.35);
    const baseYield = 100 * (1 + (s.sector - 1) * 0.35);
    const gained = Math.round(baseYield * s.mult * razorBonus * streakMult);
    const marginSec = Math.max(0.01, s.collapseTime - s.chargeTime);

    labAudio.playHarvest(isRazor);
    s.shake = isRazor ? 14 : 6;
    s.flashAlpha = isRazor ? 0.38 : 0.18;
    s.flashColor = isRazor ? '#ffb800' : '#00f0ff';
    spawnBurst(isRazor ? 42 : 20, isRazor ? '#ffb800' : '#00f0ff', isRazor ? 340 : 210);

    const nextTotal = s.totalScore + gained;
    const nextBank = s.sectorBank + gained;
    const nextStreak = s.streak + 1;

    setTotalScore(nextTotal);
    setSectorBank(nextBank);
    setStreak(nextStreak);
    onReportScore(nextTotal, Math.round(gained / 15) + (isRazor ? 35 : 10));

    setFeedback({
      title: isRazor
        ? lang === 'ko'
          ? `★ 임계 칼날 수확! +${gained.toLocaleString()}`
          : `★ RAZOR EDGE HARVEST! +${gained.toLocaleString()}`
        : lang === 'ko'
        ? `수확 성공 +${gained.toLocaleString()}`
        : `HARVESTED +${gained.toLocaleString()}`,
      detail:
        lang === 'ko'
          ? `붕괴까지 ${marginSec.toFixed(2)}초 남기고 탈출 (배율 x${s.mult.toFixed(1)}${isRazor ? ` · 임계 x${razorBonus.toFixed(1)}` : ''})`
          : `Escaped ${marginSec.toFixed(2)}s before collapse (x${s.mult.toFixed(1)}${isRazor ? ` · Razor x${razorBonus.toFixed(1)}` : ''})`,
      color: isRazor ? '#ffb800' : '#00f0ff',
    });

    if (nextBank >= s.quota) {
      triggerModDraft();
    }
  }, [lang, onReportScore, triggerModDraft]);

  const handleMeltdown = useCallback(() => {
    const s = simRef.current;
    s.holding = false;
    setHolding(false);

    // Check Quantum Rewind mod!
    if ((s.mods.rewind ?? 0) > 0) {
      const saved = Math.round(100 * s.mult * 0.5);
      setMods((prev) => ({ ...prev, rewind: Math.max(0, (prev.rewind ?? 1) - 1) }));
      const nextTotal = s.totalScore + saved;
      const nextBank = s.sectorBank + saved;
      setTotalScore(nextTotal);
      setSectorBank(nextBank);
      labAudio.playHarvest(false);
      s.flashAlpha = 0.35;
      s.flashColor = '#38bdf8';
      spawnBurst(30, '#38bdf8', 260);
      setFeedback({
        title: lang === 'ko' ? `양자 역행 발동! +${saved.toLocaleString()} 보존` : `QUANTUM REWIND! +${saved.toLocaleString()} SAVED`,
        detail: lang === 'ko' ? '붕괴를 역행시켜 방패를 보호했습니다' : 'Rewound collapse and preserved shield integrity',
        color: '#38bdf8',
      });
      if (nextBank >= s.quota) triggerModDraft();
      return;
    }

    labAudio.playMeltdown();
    s.shake = 22;
    s.flashAlpha = 0.48;
    s.flashColor = '#ff2a85';
    spawnBurst(54, '#ff2a85', 380);

    const nextShields = s.shields - 1;
    setShields(nextShields);
    setStreak(0);
    setFeedback({
      title: lang === 'ko' ? '코어 임계 붕괴!! (MELTDOWN)' : 'CORE MELTDOWN!!',
      detail:
        lang === 'ko'
          ? `직전 배율 x${s.mult.toFixed(1)} 증발 — 0.1초만 일찍 떼면 대박이었는데!`
          : `Lost x${s.mult.toFixed(1)} — released just a split second too late!`,
      color: '#ff2a85',
    });

    if (nextShields <= 0) {
      setGameOver(true);
      onReportScore(s.totalScore, 20);
    }
  }, [lang, onReportScore, triggerModDraft]);

  const applyMod = (mod: LawMod) => {
    labAudio.playUi(true);
    setMods((prev) => ({ ...prev, [mod.id]: (prev[mod.id] ?? 0) + 1 }));
    setSector((s) => s + 1);
    setSectorBank(0);
    setQuota((q) => Math.round(q * 2.15 + 350));
    setModChoices(null);
  };

  const resetRun = () => {
    labAudio.playUi(true);
    labAudio.stopTension();
    setSector(1);
    setTotalScore(0);
    setSectorBank(0);
    setQuota(600);
    setShields(3);
    setStreak(0);
    setMods({});
    setModChoices(null);
    setGameOver(false);
    setFeedback(null);
    setLiveMult(1.0);
    setLiveDanger(0);
    simRef.current.holding = false;
    simRef.current.sparks = [];
  };

  // Keyboard SPACE support
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        startCharge();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        releaseHarvest();
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      labAudio.stopTension();
    };
  }, [startCharge, releaseHarvest]);

  // Main Canvas Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = simRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      if (s.holding) {
        const progress = s.chargeTime / s.collapseTime;
        const dilation = progress > 0.78 ? Math.pow(0.75, s.mods.dilation ?? 0) : 1;
        s.chargeTime += dt * dilation;

        const expSpeed = 1.0 + (s.mods.expCore ?? 0) * 0.38;
        s.mult = Math.pow(2.15, s.chargeTime * expSpeed);

        const radarShift = (s.mods.radar ?? 0) * 0.14;
        const rawDanger = Math.max(0, (s.chargeTime / s.collapseTime - (0.58 - radarShift)) / (0.42 + radarShift));
        s.danger = Math.min(1, rawDanger);

        labAudio.updateTension(Math.min(1, s.chargeTime / 4.2), s.danger);

        // Accelerating heartbeat as danger climbs
        const beatInterval = Math.max(0.14, 0.52 - s.danger * 0.36);
        s.pulseBeatTimer += dt;
        if (s.pulseBeatTimer >= beatInterval) {
          s.pulseBeatTimer = 0;
          labAudio.playHeartbeat(s.danger);
          s.shake = Math.max(s.shake, 2 + s.danger * 7);
        }

        // Emit plasma sparks while charging
        if (Math.random() < 0.4 + s.danger * 0.5) {
          const a = Math.random() * Math.PI * 2;
          const dist = 55 + Math.min(90, s.chargeTime * 22);
          s.sparks.push({
            x: Math.cos(a) * dist,
            y: Math.sin(a) * dist,
            vx: -Math.cos(a) * 110,
            vy: -Math.sin(a) * 110,
            life: 0.35,
            maxLife: 0.35,
            color: s.danger > 0.55 ? '#ff2a85' : s.danger > 0.2 ? '#ffb800' : '#00f0ff',
            size: 2.2,
          });
        }

        setLiveMult(s.mult);
        setLiveDanger(s.danger);

        if (s.chargeTime >= s.collapseTime) {
          handleMeltdown();
        }
      }

      s.ringAngle += dt * (0.7 + (s.holding ? s.chargeTime * 1.8 : 0));
      s.shake = Math.max(0, s.shake - dt * 26);
      s.flashAlpha = Math.max(0, s.flashAlpha - dt * 1.5);

      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const p = s.sparks[i];
        p.life -= dt;
        if (p.life <= 0) {
          s.sparks.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }

      // Render
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#05060c';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5 + (Math.random() - 0.5) * s.shake;
      const cy = h * 0.48 + (Math.random() - 0.5) * s.shake;

      // Ambient radial aura
      const coreColor = s.danger > 0.65 ? '#ff2a85' : s.danger > 0.25 ? '#ffb800' : '#00f0ff';
      const coreRadius = 46 + (s.holding ? Math.min(82, s.chargeTime * 21) : Math.sin(now * 0.003) * 4);

      const bgGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, coreRadius * 3.1);
      bgGrad.addColorStop(0, `${coreColor}44`);
      bgGrad.addColorStop(0.5, `${coreColor}12`);
      bgGrad.addColorStop(1, 'rgba(5,6,12,0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Containment rings (micro-jitter when approaching meltdown!)
      ctx.save();
      ctx.translate(cx, cy);
      for (let r = 0; r < 3; r++) {
        ctx.save();
        const jitter = s.danger > 0.35 ? (Math.random() - 0.5) * s.danger * 9 : 0;
        ctx.rotate(s.ringAngle * (r % 2 === 0 ? 1 : -1.35) + r);
        ctx.strokeStyle = r === 0 ? coreColor : r === 1 ? '#a855f7' : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = r === 0 ? 2.5 : 1.5;
        ctx.setLineDash(r === 0 ? [24, 14] : [10, 18]);
        ctx.beginPath();
        ctx.arc(jitter, -jitter, coreRadius + 24 + r * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Volatile plasma arcs during danger
      if (s.holding && s.danger > 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const arcs = Math.floor(2 + s.danger * 6);
        for (let a = 0; a < arcs; a++) {
          const ang = Math.random() * Math.PI * 2;
          ctx.strokeStyle = s.danger > 0.6 ? '#ff2a85' : '#ffb800';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * coreRadius * 0.7, Math.sin(ang) * coreRadius * 0.7);
          const midR = coreRadius * (1.2 + Math.random() * 0.45);
          ctx.lineTo(Math.cos(ang + 0.14) * midR, Math.sin(ang + 0.14) * midR);
          ctx.lineTo(Math.cos(ang - 0.1) * (midR + 30), Math.sin(ang - 0.1) * (midR + 30));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Star core with chromatic aberration split at high danger!
      if (s.danger > 0.45) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(0,240,255,0.5)';
        ctx.beginPath();
        ctx.arc(-s.danger * 6, 0, coreRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,42,133,0.5)';
        ctx.beginPath();
        ctx.arc(s.danger * 6, 0, coreRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }

      const coreGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, coreRadius);
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.45, coreColor);
      coreGrad.addColorStop(1, `${coreColor}18`);
      ctx.fillStyle = coreGrad;
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = 35;
      ctx.beginPath();
      ctx.arc(0, 0, coreRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Particles
      ctx.globalCompositeOperation = 'lighter';
      for (const p of s.sparks) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (s.flashAlpha > 0.01) {
        ctx.fillStyle = s.flashColor;
        ctx.globalAlpha = s.flashAlpha;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [handleMeltdown]);

  const quotaPct = Math.min(100, (sectorBank / Math.max(1, quota)) * 100);

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden">
      <canvas
        ref={canvasRef}
        onMouseDown={startCharge}
        onMouseUp={releaseHarvest}
        onMouseLeave={() => {
          if (simRef.current.holding) releaseHarvest();
        }}
        onTouchStart={(e) => {
          e.preventDefault();
          startCharge();
        }}
        onTouchEnd={(e) => {
          e.preventDefault();
          releaseHarvest();
        }}
        className="absolute inset-0 w-full h-full cursor-pointer touch-none"
      />

      {/* Top Telemetry HUD */}
      <div className="relative z-10 pointer-events-none px-4 pt-16 sm:pt-20 max-w-4xl w-full mx-auto">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10 backdrop-blur-md">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">
              {lang === 'ko' ? `섹터 ${sector} 할당량` : `SECTOR ${sector} QUOTA`}
            </div>
            <div className="font-mono-num font-black text-sm sm:text-base text-cyan-300 mt-0.5">
              {sectorBank.toLocaleString()} / {quota.toLocaleString()}
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all" style={{ width: `${quotaPct}%` }} />
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10 backdrop-blur-md text-center">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">TOTAL ENTROPY</div>
            <div className="font-mono-num font-black text-lg sm:text-2xl text-white">
              {totalScore.toLocaleString()}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10 backdrop-blur-md flex flex-col items-end justify-center">
            <div className="flex items-center gap-1.5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Shield
                  key={idx}
                  className={`w-5 h-5 ${idx < shields ? 'text-cyan-400 fill-cyan-400/25' : 'text-slate-700'}`}
                />
              ))}
            </div>
            <div className="text-[11px] font-mono-num text-amber-300 mt-1 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              {lang === 'ko' ? `연속 ${streak}` : `STREAK ${streak}`}
            </div>
          </div>
        </div>
      </div>

      {/* Center Live Multiplier Overlay */}
      <div className="relative z-10 pointer-events-none flex flex-col items-center justify-center my-auto px-4 text-center">
        <div
          className={`font-display font-black transition-transform duration-75 ${
            holding ? 'text-5xl sm:text-7xl scale-105' : 'text-3xl sm:text-5xl opacity-85'
          }`}
          style={{
            color: liveDanger > 0.6 ? '#ff2a85' : liveDanger > 0.25 ? '#ffb800' : '#ffffff',
            textShadow: `0 0 32px ${liveDanger > 0.6 ? '#ff2a85aa' : '#00f0ff88'}`,
          }}
        >
          ×{liveMult.toFixed(2)}
        </div>

        {holding && liveDanger > 0.35 && (
          <div className="mt-2 px-3 py-1 rounded-full bg-rose-500/25 border border-rose-400 text-rose-200 text-xs font-black tracking-widest uppercase animate-glitch">
            {liveDanger > 0.72
              ? lang === 'ko' ? '⚠ 붕괴 임박! 지금 떼세요!!' : '⚠ CRITICAL! RELEASE NOW!!'
              : lang === 'ko' ? '임계 구역 진입 — 칼날 수확 가능' : 'RAZOR ZONE — HIGH BONUS'}
          </div>
        )}

        {feedback && !holding && (
          <div className="mt-4 px-5 py-2.5 rounded-2xl bg-slate-950/85 border border-white/15 backdrop-blur-md animate-pop-in">
            <div className="font-display font-black text-base sm:text-lg" style={{ color: feedback.color }}>
              {feedback.title}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">{feedback.detail}</div>
          </div>
        )}
      </div>

      {/* Bottom Interactive Hold Trigger */}
      <div className="relative z-10 pb-6 px-4 flex flex-col items-center gap-2.5">
        <button
          onMouseDown={startCharge}
          onMouseUp={releaseHarvest}
          onMouseLeave={() => {
            if (simRef.current.holding) releaseHarvest();
          }}
          onTouchStart={(e) => {
            e.preventDefault();
            startCharge();
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            releaseHarvest();
          }}
          className={`w-full max-w-sm py-4 rounded-2xl font-display font-black text-base sm:text-lg tracking-wider transition-all cursor-pointer select-none ${
            holding
              ? 'bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 text-white scale-95 shadow-[0_0_45px_rgba(255,42,133,0.65)]'
              : 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_32px_rgba(0,240,255,0.4)] hover:scale-[1.02]'
          }`}
        >
          {holding
            ? lang === 'ko' ? '손을 떼어 수확! (RELEASE)' : 'RELEASE TO HARVEST!'
            : lang === 'ko' ? '꾹 눌러 에너지 주입 [SPACE]' : 'HOLD TO INJECT ENERGY [SPACE]'}
        </button>

        <p className="text-[11px] text-slate-400 text-center">
          {lang === 'ko'
            ? '코어가 붉게 떨리며 붕괴하기 직전 0.3초에 손을 떼면 임계 보너스(×2.2)!'
            : 'Release right as the star fractures crimson for a ×2.2 Razor Edge bonus!'}
        </p>
      </div>

      {/* Physics Law Mod Draft Modal */}
      {modChoices && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="max-w-3xl w-full animate-pop-in">
            <div className="text-center mb-5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-300/50 text-amber-200 text-xs font-black mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                {lang === 'ko' ? `섹터 ${sector} 할당량 돌파!` : `SECTOR ${sector} CLEARED!`}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-black text-white">
                {lang === 'ko' ? '물리 법칙 개조 선택' : 'MUTATE PHYSICS LAW'}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {modChoices.map((mod) => (
                <button
                  key={mod.id}
                  onClick={() => applyMod(mod)}
                  className="p-5 rounded-2xl bg-slate-900/95 border border-white/15 hover:border-cyan-300 text-left transition hover:-translate-y-1 cursor-pointer"
                >
                  <Zap className="w-6 h-6 mb-3" style={{ color: mod.color }} />
                  <div className="font-display font-extrabold text-white text-base">{mod.name[lang]}</div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">{mod.desc[lang]}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {gameOver && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="max-w-md w-full rounded-3xl bg-slate-950 border border-rose-500/50 p-6 text-center animate-pop-in">
            <h3 className="font-display text-3xl font-black text-rose-400">
              {lang === 'ko' ? '코어 완전 붕괴' : 'REACTOR LOST'}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              {lang === 'ko' ? `섹터 ${sector} 도달` : `Reached Sector ${sector}`}
            </p>
            <div className="my-5 p-4 rounded-2xl bg-slate-900 border border-white/10">
              <div className="text-[11px] text-slate-400">FINAL ENTROPY</div>
              <div className="font-mono-num text-3xl font-black text-white mt-1">
                {totalScore.toLocaleString()}
              </div>
            </div>
            <button
              onClick={resetRun}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 text-slate-950 font-display font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              {lang === 'ko' ? '다시 도전 (한 번만 더!)' : 'TRY AGAIN'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
