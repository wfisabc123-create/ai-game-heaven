import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bug, Clock, Cpu, Sparkles, Zap } from 'lucide-react';
import { labAudio } from '../lib/audio';
import type { Lang } from '../lib/storage';

interface ParasiteEngineProps {
  lang: Lang;
  onReportScore: (score: number, dopamine: number) => void;
}

interface FallenOrb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  digit: string;
  value: number;
  color: string;
  radius: number;
}

interface PhantomCursor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  angle: number;
  clickTimer: number;
}

interface GlitchPopup {
  id: number;
  x: number; // percent 12..72
  y: number; // percent 18..68
  title: string;
  reward: number;
}

const AI_WHISPERS: Record<number, { ko: string; en: string }> = {
  0: {
    ko: '관찰 기록 #01: 피험자가 아무 설명도 없는 버튼을 누르기 시작했다.',
    en: 'LOG #01: Subject began pressing an unlabeled button without hesitation.',
  },
  1: {
    ko: '관찰 기록 #02: 도파민 수치 상승. 숫자의 중력 잠금을 해제한다.',
    en: 'LOG #02: Dopamine spike detected. Disabling gravity lock on score digits.',
  },
  2: {
    ko: '관찰 기록 #03: 흥미롭군. 피험자의 커서를 복제해 자율 기생체를 배양한다.',
    en: 'LOG #03: Fascinating. Cloning subject cursor into autonomous parasites.',
  },
  3: {
    ko: '관찰 기록 #04: 경고 — 피험자가 이제 ‘남은 시간’ 자체를 뜯어먹기 시작했다.',
    en: 'LOG #04: WARNING — Subject is now literally devouring the countdown clock.',
  },
  4: {
    ko: '관찰 기록 #05: 시스템 에러 창까지 에너지원으로 포획 중. 통제 불가.',
    en: 'LOG #05: System error popups are being hunted for profit. Containment failing.',
  },
  5: {
    ko: '관찰 기록 #06: 특이점 돌파. 이제 누가 누구를 실험하는지 알 수 없다.',
    en: 'LOG #06: Singularity reached. Unclear who is experimenting on whom.',
  },
};

function formatCompact(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.floor(n).toLocaleString();
}

export const ParasiteEngine: React.FC<ParasiteEngineProps> = ({ lang, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [matter, setMatter] = useState(0);
  const [peakMatter, setPeakMatter] = useState(0);
  const [stage, setStage] = useState(0); // 0..5
  const [ascensions, setAscensions] = useState(0);
  const [clickPower, setClickPower] = useState(1);
  const [parasiteCount, setParasiteCount] = useState(0);
  const [orbDropRate, setOrbDropRate] = useState(1);
  const [decayClock, setDecayClock] = useState(45.0);
  const [popups, setPopups] = useState<GlitchPopup[]>([]);
  const [clickPulse, setClickPulse] = useState(false);

  const simRef = useRef({
    orbs: [] as FallenOrb[],
    cursors: [] as PhantomCursor[],
    nextOrbId: 1,
    width: 900,
    height: 600,
    mouseX: -999,
    mouseY: -999,
    stage: 0,
    matter: 0,
    peakMatter: 0,
    ascMult: 1,
    clickPower: 1,
    orbDropRate: 1,
  });

  const ascMult = Math.pow(5, ascensions);
  simRef.current.stage = stage;
  simRef.current.matter = matter;
  simRef.current.peakMatter = peakMatter;
  simRef.current.ascMult = ascMult;
  simRef.current.clickPower = clickPower;
  simRef.current.orbDropRate = orbDropRate;

  const addMatter = useCallback(
    (rawAmount: number) => {
      const gained = Math.max(1, Math.round(rawAmount * Math.pow(5, ascensions)));
      setMatter((prev) => {
        const next = prev + gained;
        setPeakMatter((p) => {
          const best = Math.max(p, next);
          onReportScore(best, Math.min(40, Math.max(2, Math.log10(gained + 10) * 6)));
          return best;
        });

        // Auto-unlock reality mutations at milestone thresholds!
        setStage((curStage) => {
          let target = curStage;
          if (next >= 25 && target < 1) target = 1;
          if (next >= 120 && target < 2) target = 2;
          if (next >= 450 && target < 3) target = 3;
          if (next >= 1500 && target < 4) target = 4;
          if (next >= 8000 && target < 5) target = 5;
          if (target > curStage) {
            labAudio.playMutation();
          }
          return target;
        });
        return next;
      });
    },
    [ascensions, onReportScore]
  );

  const spawnDigitOrb = useCallback((value: number, fromTop = false) => {
    const s = simRef.current;
    if (s.orbs.length > 55) return;
    const digits = ['0', '1', '7', '9', '∞', 'Δ', '∑'];
    const colors = ['#00f0ff', '#a855f7', '#ff2a85', '#ffb800', '#34d399'];
    s.orbs.push({
      id: s.nextOrbId++,
      x: s.width * (0.25 + Math.random() * 0.5),
      y: fromTop ? 92 : s.height * 0.42,
      vx: (Math.random() - 0.5) * 280,
      vy: fromTop ? 40 : -140 - Math.random() * 160,
      digit: digits[Math.floor(Math.random() * digits.length)],
      value,
      color: colors[Math.floor(Math.random() * colors.length)],
      radius: 17,
    });
  }, []);

  const handleExtractClick = useCallback(() => {
    labAudio.unlock();
    labAudio.playGlitchPop(stage * 2);
    setClickPulse(true);
    setTimeout(() => setClickPulse(false), 90);

    const amount = clickPower * (1 + stage * 0.8);
    addMatter(amount);

    if (stage >= 1) {
      const drops = Math.min(4, orbDropRate);
      for (let i = 0; i < drops; i++) {
        spawnDigitOrb(Math.round(amount * 3.5), i % 2 === 0);
      }
    }
  }, [addMatter, clickPower, orbDropRate, spawnDigitOrb, stage]);

  const handleDevourTime = () => {
    if (stage < 3) return;
    labAudio.unlock();
    labAudio.playMutation();
    const reward = Math.round((45 + clickPower * 18) * (1 + stage));
    addMatter(reward);
    for (let i = 0; i < 4; i++) spawnDigitOrb(Math.round(reward * 0.5), true);
    setDecayClock((t) => {
      const next = t - 4.5;
      if (next <= 0) {
        // Paradox bonus!
        addMatter(reward * 5);
        return 45.0;
      }
      return next;
    });
  };

  const handleConsumePopup = (popup: GlitchPopup) => {
    labAudio.playHarvest(true);
    setPopups((prev) => prev.filter((p) => p.id !== popup.id));
    addMatter(popup.reward);
    for (let i = 0; i < 5; i++) spawnDigitOrb(Math.round(popup.reward * 0.35), false);
  };

  // Sync autonomous parasite cursors with parasiteCount + stage unlock bonus
  useEffect(() => {
    const desired = parasiteCount + (stage >= 2 ? 2 : 0);
    const s = simRef.current;
    while (s.cursors.length < desired) {
      s.cursors.push({
        x: Math.random() * s.width,
        y: Math.random() * s.height,
        vx: (Math.random() - 0.5) * 180,
        vy: (Math.random() - 0.5) * 180,
        color: s.cursors.length % 2 === 0 ? '#00f0ff' : '#ff2a85',
        angle: 0,
        clickTimer: Math.random() * 1.2,
      });
    }
  }, [parasiteCount, stage]);

  // Reality Decay Timer + Glitch Popup Spawner
  useEffect(() => {
    const iv = window.setInterval(() => {
      if (simRef.current.stage >= 3) {
        setDecayClock((prev) => {
          if (prev <= 0.2) {
            addMatter(120 + simRef.current.clickPower * 25);
            return 45.0;
          }
          return Math.max(0, prev - 0.2);
        });
      }

      if (simRef.current.stage >= 4 && Math.random() < 0.14) {
        setPopups((prev) => {
          if (prev.length >= 3) return prev;
          const titles = [
            '⚠ DOPAMINE_LEAK.exe',
            '⚠ GRAVITY_OVERFLOW',
            '⚠ UI_MUTATION_0xFF',
            '⚠ FREE_ENTROPY.dll',
          ];
          return [
            ...prev,
            {
              id: Date.now() + Math.random(),
              x: 10 + Math.random() * 58,
              y: 22 + Math.random() * 44,
              title: titles[Math.floor(Math.random() * titles.length)],
              reward: Math.round((180 + simRef.current.clickPower * 35) * (1 + simRef.current.stage)),
            },
          ];
        });
      }
    }, 200);
    return () => clearInterval(iv);
  }, [addMatter]);

  // Live 2D Physics Canvas for Fallen Digit Orbs & Autonomous Parasite Cursors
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
      simRef.current.width = rect.width;
      simRef.current.height = rect.height;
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
      const w = s.width;
      const h = s.height;
      const floorY = h - 135;

      // Update bouncy physics digit-orbs
      for (let i = s.orbs.length - 1; i >= 0; i--) {
        const o = s.orbs[i];
        o.vy += 580 * dt; // Gravity!
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        if (o.x < o.radius || o.x > w - o.radius) {
          o.vx *= -0.78;
          o.x = Math.max(o.radius, Math.min(w - o.radius, o.x));
        }
        if (o.y > floorY - o.radius) {
          o.y = floorY - o.radius;
          o.vy *= -0.68;
          o.vx *= 0.94;
        }

        // Player cursor sweeps orbs to devour them!
        if (Math.hypot(o.x - s.mouseX, o.y - s.mouseY) < o.radius + 34) {
          s.orbs.splice(i, 1);
          labAudio.playGlitchPop(6);
          addMatter(o.value);
        }
      }

      // Update Autonomous Parasite Cursors!
      for (const c of s.cursors) {
        let targetX = w * 0.5;
        let targetY = h * 0.45;
        let targetOrbIdx = -1;

        if (s.orbs.length > 0) {
          let bestD = 9999;
          for (let i = 0; i < s.orbs.length; i++) {
            const d = Math.hypot(s.orbs[i].x - c.x, s.orbs[i].y - c.y);
            if (d < bestD) {
              bestD = d;
              targetOrbIdx = i;
              targetX = s.orbs[i].x;
              targetY = s.orbs[i].y;
            }
          }
        }

        const dx = targetX - c.x;
        const dy = targetY - c.y;
        const dist = Math.hypot(dx, dy) || 1;
        c.vx += ((dx / dist) * 320 - c.vx) * Math.min(1, dt * 6);
        c.vy += ((dy / dist) * 320 - c.vy) * Math.min(1, dt * 6);
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.angle = Math.atan2(c.vy, c.vx);

        if (targetOrbIdx >= 0 && dist < 24 && s.orbs[targetOrbIdx]) {
          const eaten = s.orbs.splice(targetOrbIdx, 1)[0];
          addMatter(eaten.value);
          labAudio.playGlitchPop(4);
        } else {
          c.clickTimer -= dt;
          if (c.clickTimer <= 0 && dist < 95) {
            c.clickTimer = 1.05;
            addMatter(Math.max(2, s.clickPower * 1.4));
          }
        }
      }

      // Render Physics Layer
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#05060c';
      ctx.fillRect(0, 0, w, h);

      // Subtle living neural grid
      ctx.strokeStyle = s.stage >= 5 ? 'rgba(255,42,133,0.12)' : 'rgba(0,240,255,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 60) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 60) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Gravity Floor line (once Gravity Breach unlocks)
      if (s.stage >= 1) {
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, floorY);
        ctx.lineTo(w, floorY);
        ctx.stroke();
      }

      // Fallen Digit Orbs
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const o of s.orbs) {
        ctx.save();
        ctx.fillStyle = `${o.color}28`;
        ctx.strokeStyle = o.color;
        ctx.shadowColor = o.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 14px "JetBrains Mono", monospace';
        ctx.fillText(o.digit, o.x, o.y + 1);
        ctx.restore();
      }

      // Autonomous Parasite Cursors
      for (const c of s.cursors) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.angle + Math.PI / 4);
        ctx.fillStyle = c.color;
        ctx.shadowColor = c.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(8, 8);
        ctx.lineTo(0, 4);
        ctx.lineTo(-8, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [addMatter]);

  const clickUpgradeCost = Math.round(18 * Math.pow(1.65, clickPower - 1));
  const parasiteCost = Math.round(85 * Math.pow(1.85, parasiteCount));
  const gravityCost = Math.round(60 * Math.pow(2.0, orbDropRate - 1));
  const ascendCost = Math.round(8000 * Math.pow(4.5, ascensions));

  return (
    <div
      className="relative w-full h-full overflow-hidden flex flex-col justify-between"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        simRef.current.mouseX = e.clientX - rect.left;
        simRef.current.mouseY = e.clientY - rect.top;
      }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Top Observer Whisper & Edible Time Devourer */}
      <div className="relative z-10 px-4 pt-16 sm:pt-20 max-w-4xl w-full mx-auto flex flex-col items-center gap-2.5">
        {/* AI Observer Terminal */}
        <div className="w-full px-4 py-2 rounded-2xl bg-slate-950/85 border border-emerald-400/35 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="font-mono-num text-xs sm:text-sm text-emerald-200 truncate">
              {AI_WHISPERS[stage][lang]}
            </span>
          </div>
          <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
            MUTATION {stage + 1}/6
          </span>
        </div>

        {/* STAGE 4 UNLOCK: Edible Countdown Clock! */}
        {stage >= 3 && (
          <button
            onClick={handleDevourTime}
            className="group flex items-center gap-2.5 px-5 py-2 rounded-2xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/70 text-rose-100 shadow-[0_0_24px_rgba(255,42,133,0.35)] transition active:scale-95 cursor-pointer animate-pop-in"
          >
            <Clock className="w-4 h-4 text-rose-300 animate-spin" />
            <span className="font-mono-num font-black text-base text-white">
              {decayClock.toFixed(1)}s
            </span>
            <span className="text-xs font-bold text-rose-200">
              {lang === 'ko' ? '← 클릭해서 시간을 뜯어먹으세요!' : '← CLICK TO EAT TIME!'}
            </span>
          </button>
        )}
      </div>

      {/* Center Mutating Core */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto px-4">
        <div className="text-[11px] uppercase tracking-[0.25em] text-slate-400 mb-1">
          VOID MATTER {ascensions > 0 && `· ASCENSION ×${ascMult}`}
        </div>
        <div
          className={`font-display font-black text-5xl sm:text-7xl tracking-tight mb-6 ${
            stage >= 5
              ? 'text-transparent bg-clip-text prismatic-bg'
              : stage >= 1
              ? 'text-cyan-300'
              : 'text-white'
          }`}
          style={{ textShadow: '0 0 32px rgba(0,240,255,0.35)' }}
        >
          {formatCompact(matter)}
        </div>

        <button
          onClick={handleExtractClick}
          className={`relative px-10 py-5 rounded-3xl font-display font-black text-lg sm:text-xl tracking-wider transition-all cursor-pointer select-none border-2 ${
            clickPulse ? 'scale-92' : 'hover:scale-105'
          } ${
            stage >= 5
              ? 'prismatic-bg text-slate-950 border-white shadow-[0_0_50px_rgba(255,42,133,0.55)]'
              : 'bg-slate-950/90 text-cyan-200 border-cyan-400 shadow-[0_0_38px_rgba(0,240,255,0.4)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Zap className="w-5 h-5" />
            {lang === 'ko'
              ? `추출 (+${formatCompact(clickPower * (1 + stage * 0.8) * ascMult)})`
              : `EXTRACT (+${formatCompact(clickPower * (1 + stage * 0.8) * ascMult)})`}
          </span>
        </button>

        {stage >= 1 && (
          <div className="mt-3 text-[11px] text-cyan-300/90 animate-pop-in">
            {lang === 'ko'
              ? '↓ 바닥에 쏟아진 숫자 구슬에 마우스를 스쳐 흡수하세요!'
              : '↓ Sweep your cursor across fallen digit orbs to absorb them!'}
          </div>
        )}
      </div>

      {/* STAGE 5 UNLOCK: Edible Glitch Error Popups! */}
      {popups.map((p) => (
        <div
          key={p.id}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          className="fixed z-20 w-56 rounded-xl bg-slate-950/95 border-2 border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.45)] p-3 animate-pop-in"
        >
          <div className="flex items-center gap-1.5 text-amber-300 font-mono-num text-xs font-black mb-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">{p.title}</span>
          </div>
          <button
            onClick={() => handleConsumePopup(p)}
            className="w-full py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition"
          >
            {lang === 'ko'
              ? `에러 포획 (+${formatCompact(p.reward * ascMult)})`
              : `CONSUME (+${formatCompact(p.reward * ascMult)})`}
          </button>
        </div>
      ))}

      {/* Bottom Mutation Control Bar */}
      <div className="relative z-10 px-4 pb-4 max-w-4xl w-full mx-auto">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            onClick={() => {
              if (matter < clickUpgradeCost) return;
              labAudio.playUi(true);
              setMatter((m) => m - clickUpgradeCost);
              setClickPower((p) => p + Math.max(1, Math.round(p * 0.65)));
            }}
            disabled={matter < clickUpgradeCost}
            className={`p-3 rounded-2xl border text-left transition ${
              matter >= clickUpgradeCost
                ? 'bg-slate-900/90 hover:bg-slate-800 border-cyan-400/50 cursor-pointer'
                : 'bg-slate-950/70 border-white/10 opacity-50 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-cyan-300">
              <span className="flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5" /> {lang === 'ko' ? '추출 변이' : 'AMP CLICK'}
              </span>
              <span className="font-mono-num">{formatCompact(clickUpgradeCost)}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">PWR {formatCompact(clickPower)}</div>
          </button>

          <button
            onClick={() => {
              if (matter < gravityCost) return;
              labAudio.playUi(true);
              setMatter((m) => m - gravityCost);
              setOrbDropRate((r) => r + 1);
            }}
            disabled={matter < gravityCost}
            className={`p-3 rounded-2xl border text-left transition ${
              matter >= gravityCost
                ? 'bg-slate-900/90 hover:bg-slate-800 border-fuchsia-400/50 cursor-pointer'
                : 'bg-slate-950/70 border-white/10 opacity-50 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-fuchsia-300">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> {lang === 'ko' ? '중력 붕괴+' : 'DIGIT RAIN'}
              </span>
              <span className="font-mono-num">{formatCompact(gravityCost)}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">×{orbDropRate} ORBS</div>
          </button>

          <button
            onClick={() => {
              if (matter < parasiteCost) return;
              labAudio.playMutation();
              setMatter((m) => m - parasiteCost);
              setParasiteCount((c) => c + 1);
            }}
            disabled={matter < parasiteCost}
            className={`p-3 rounded-2xl border text-left transition ${
              matter >= parasiteCost
                ? 'bg-slate-900/90 hover:bg-slate-800 border-emerald-400/50 cursor-pointer'
                : 'bg-slate-950/70 border-white/10 opacity-50 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
              <span className="flex items-center gap-1">
                <Bug className="w-3.5 h-3.5" /> {lang === 'ko' ? '기생 커서+' : 'PARASITE+'}
              </span>
              <span className="font-mono-num">{formatCompact(parasiteCost)}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {parasiteCount + (stage >= 2 ? 2 : 0)} {lang === 'ko' ? '개체 활성' : 'ACTIVE'}
            </div>
          </button>

          <button
            onClick={() => {
              if (matter < ascendCost) return;
              labAudio.playMutation();
              setAscensions((a) => a + 1);
              setMatter(0);
              setClickPower(2);
              setOrbDropRate(1);
              setParasiteCount(0);
              setPopups([]);
              simRef.current.orbs = [];
            }}
            disabled={matter < ascendCost}
            className={`p-3 rounded-2xl border text-left transition ${
              matter >= ascendCost
                ? 'prismatic-bg text-slate-950 border-white font-black cursor-pointer'
                : 'bg-slate-950/70 border-white/10 opacity-50 cursor-not-allowed text-amber-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span>★ {lang === 'ko' ? '특이점 승천' : 'ASCEND ×5'}</span>
              <span className="font-mono-num">{formatCompact(ascendCost)}</span>
            </div>
            <div className="text-[11px] opacity-80 mt-1">
              {lang === 'ko' ? `현재 영구 ×${ascMult}` : `NOW ×${ascMult}`}
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
