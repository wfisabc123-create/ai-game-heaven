import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Magnet, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { labAudio } from '../lib/audio';
import type { Lang } from '../lib/storage';

interface SynapseCascadeProps {
  lang: Lang;
  onReportScore: (score: number, dopamine: number) => void;
}

type NodeKind = 'normal' | 'golden' | 'prism' | 'nova';

interface DriftNode {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  kind: NodeKind;
  color: string;
  state: 'drift' | 'blooming' | 'done';
  bloomRadius: number;
  maxBloom: number;
  bloomTimer: number;
  bloomDuration: number;
  parentX?: number;
  parentY?: number;
  gen: number;
}

interface GravityWell {
  x: number;
  y: number;
  radius: number;
  life: number;
}

interface LaserRay {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
}

interface SynapseUpgrade {
  id: string;
  name: { ko: string; en: string };
  desc: { ko: string; en: string };
  color: string;
}

const UPGRADES: SynapseUpgrade[] = [
  {
    id: 'radius',
    name: { ko: '공명 반경 증폭', en: 'Bloom Expansion' },
    desc: { ko: '모든 연쇄 폭발 반경 +22% 확대', en: '+22% chain bloom radius on all nodes' },
    color: '#00f0ff',
  },
  {
    id: 'duration',
    name: { ko: '잔광 지속 연장', en: 'Resonance Sustain' },
    desc: { ko: '폭발 공명 유지 시간 +30% 증가', en: '+30% longer active resonance bloom' },
    color: '#a855f7',
  },
  {
    id: 'gravity',
    name: { ko: '중력 우물 +1', en: '+1 Gravity Well' },
    desc: { ko: '점화 전 입자를 한곳에 모으는 중력장 충전 +1', en: '+1 Gravity Well per stage to cluster chaos' },
    color: '#c084fc',
  },
  {
    id: 'prism',
    name: { ko: '프리즘 십자 노드 증가', en: 'Prism Surge' },
    desc: { ko: '화면 끝까지 레이저를 쏘는 프리즘 노드 대폭 증가', en: 'Spawns more cross-laser Prism nodes' },
    color: '#38bdf8',
  },
  {
    id: 'gold',
    name: { ko: '황금 연금술', en: 'Golden Alchemy' },
    desc: { ko: '배율을 폭증시키는 황금 노드 등장률 상승', en: 'Increases high-multiplier Golden nodes' },
    color: '#ffb800',
  },
  {
    id: 'density',
    name: { ko: '초고밀도 시냅스', en: 'Hyper Density' },
    desc: { ko: '스테이지당 입자 수 +18개 추가 (대연쇄 유발)', en: '+18 extra chaotic nodes per stage' },
    color: '#ff2a85',
  },
];

export const SynapseCascade: React.FC<SynapseCascadeProps> = ({ lang, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [stage, setStage] = useState(1);
  const [totalScore, setTotalScore] = useState(0);
  const [stageScore, setStageScore] = useState(0);
  const [chainCount, setChainCount] = useState(0);
  const [targetChains, setTargetChains] = useState(16);
  const [totalNodes, setTotalNodes] = useState(55);
  const [tool, setTool] = useState<'ignite' | 'gravity'>('ignite');
  const [gravityLeft, setGravityLeft] = useState(1);
  const [phase, setPhase] = useState<'aim' | 'cascading' | 'cleared' | 'failed'>('aim');
  const [upgrades, setUpgrades] = useState<Record<string, number>>({});
  const [upgradeDraft, setUpgradeDraft] = useState<SynapseUpgrade[] | null>(null);

  const simRef = useRef({
    nodes: [] as DriftNode[],
    wells: [] as GravityWell[],
    lasers: [] as LaserRay[],
    phase: 'aim' as 'aim' | 'cascading' | 'cleared' | 'failed',
    chainCount: 0,
    goldMult: 1,
    stageScore: 0,
    totalScore: 0,
    stage: 1,
    targetChains: 16,
    upgrades: {} as Record<string, number>,
    mouseX: -999,
    mouseY: -999,
    width: 900,
    height: 600,
  });

  simRef.current.upgrades = upgrades;
  simRef.current.totalScore = totalScore;
  simRef.current.stage = stage;
  simRef.current.targetChains = targetChains;

  const spawnStage = useCallback((nextStage: number, curUpgrades: Record<string, number>) => {
    const s = simRef.current;
    const count = Math.min(150, 52 + nextStage * 8 + (curUpgrades.density ?? 0) * 18);
    const needed = Math.min(Math.floor(count * 0.78), 14 + nextStage * 7);
    const baseBloom = 56 * (1 + (curUpgrades.radius ?? 0) * 0.22);
    const baseDur = 1.45 * (1 + (curUpgrades.duration ?? 0) * 0.3);

    const nodes: DriftNode[] = [];
    const pad = 42;
    const w = Math.max(360, s.width);
    const h = Math.max(360, s.height);

    for (let i = 0; i < count; i++) {
      const r = Math.random();
      const prismChance = 0.06 + (curUpgrades.prism ?? 0) * 0.05;
      const goldChance = 0.09 + (curUpgrades.gold ?? 0) * 0.06;
      let kind: NodeKind = 'normal';
      let color = '#00f0ff';
      if (r < prismChance) {
        kind = 'prism';
        color = '#c084fc';
      } else if (r < prismChance + goldChance) {
        kind = 'golden';
        color = '#ffb800';
      } else if (r < prismChance + goldChance + 0.07) {
        kind = 'nova';
        color = '#ff2a85';
      }

      const ang = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 52;
      nodes.push({
        id: i + 1,
        x: pad + Math.random() * (w - pad * 2),
        y: pad + 70 + Math.random() * (h - pad * 2 - 120),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: kind === 'nova' ? 9 : kind === 'golden' ? 8 : 6.5,
        kind,
        color,
        state: 'drift',
        bloomRadius: 0,
        maxBloom: kind === 'nova' ? baseBloom * 1.65 : baseBloom,
        bloomTimer: 0,
        bloomDuration: baseDur,
        gen: 0,
      });
    }

    s.nodes = nodes;
    s.wells = [];
    s.lasers = [];
    s.phase = 'aim';
    s.chainCount = 0;
    s.goldMult = 1;
    s.stageScore = 0;
    s.targetChains = needed;

    setStage(nextStage);
    setTotalNodes(count);
    setTargetChains(needed);
    setChainCount(0);
    setStageScore(0);
    setGravityLeft(1 + (curUpgrades.gravity ?? 0));
    setTool('ignite');
    setPhase('aim');
    setUpgradeDraft(null);
  }, []);

  const triggerNode = (node: DriftNode, parentX: number, parentY: number, gen: number) => {
    const s = simRef.current;
    if (node.state !== 'drift') return;
    node.state = 'blooming';
    node.bloomTimer = node.bloomDuration;
    node.parentX = parentX;
    node.parentY = parentY;
    node.gen = gen;

    s.chainCount += 1;
    if (node.kind === 'golden') s.goldMult += 0.65;
    const pts = Math.round((25 + s.chainCount * 14) * s.goldMult * (node.kind === 'golden' ? 2.5 : 1));
    s.stageScore += pts;

    labAudio.playCascadeNote(s.chainCount, node.kind === 'golden' || node.kind === 'prism');

    // Prism fires 4-way cross lasers across the arena!
    if (node.kind === 'prism') {
      const dirs = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
      for (const a of dirs) {
        const x2 = node.x + Math.cos(a) * 1200;
        const y2 = node.y + Math.sin(a) * 1200;
        s.lasers.push({ x1: node.x, y1: node.y, x2, y2, color: '#c084fc', life: 0.4 });
        for (const other of s.nodes) {
          if (other.state !== 'drift') continue;
          const dist = Math.abs((y2 - node.y) * other.x - (x2 - node.x) * other.y + x2 * node.y - y2 * node.x) /
            Math.hypot(y2 - node.y, x2 - node.x);
          const dot = (other.x - node.x) * Math.cos(a) + (other.y - node.y) * Math.sin(a);
          if (dot > 0 && dist < other.radius + 14) {
            triggerNode(other, node.x, node.y, gen + 1);
          }
        }
      }
    }

    setChainCount(s.chainCount);
    setStageScore(s.stageScore);
  };

  const handleCanvasClick = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const s = simRef.current;
    if (!canvas || s.phase !== 'aim') return;
    labAudio.unlock();

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    if (tool === 'gravity' && gravityLeft > 0) {
      s.wells.push({ x, y, radius: 195, life: 4.5 });
      setGravityLeft((g) => g - 1);
      labAudio.playUi(true);
      if (gravityLeft - 1 <= 0) setTool('ignite');
      return;
    }

    // Drop the primary Catalyst Igniter!
    const igniterBloom = 74 * (1 + (s.upgrades.radius ?? 0) * 0.22);
    const igniterDur = 1.65 * (1 + (s.upgrades.duration ?? 0) * 0.3);
    s.nodes.push({
      id: 99999,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 10,
      kind: 'nova',
      color: '#ffffff',
      state: 'blooming',
      bloomRadius: 12,
      maxBloom: igniterBloom,
      bloomTimer: igniterDur,
      bloomDuration: igniterDur,
      gen: 0,
    });
    s.phase = 'cascading';
    setPhase('cascading');
    labAudio.playCascadeNote(0, true);
  };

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
    spawnStage(1, {});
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

      // Update gravity wells
      for (let i = s.wells.length - 1; i >= 0; i--) {
        const well = s.wells[i];
        well.life -= dt;
        if (well.life <= 0) {
          s.wells.splice(i, 1);
          continue;
        }
        for (const n of s.nodes) {
          if (n.state !== 'drift') continue;
          const dx = well.x - n.x;
          const dy = well.y - n.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < well.radius) {
            const pull = (1 - dist / well.radius) * 320;
            n.vx += (dx / dist) * pull * dt;
            n.vy += (dy / dist) * pull * dt;
            n.vx *= 0.96;
            n.vy *= 0.96;
          }
        }
      }

      // Update nodes
      let anyActive = false;
      for (const n of s.nodes) {
        if (n.state === 'drift') {
          n.x += n.vx * dt;
          n.y += n.vy * dt;
          if (n.x < 16 || n.x > w - 16) n.vx *= -1;
          if (n.y < 86 || n.y > h - 86) n.vy *= -1;
          n.x = Math.max(16, Math.min(w - 16, n.x));
          n.y = Math.max(86, Math.min(h - 86, n.y));
        } else if (n.state === 'blooming') {
          anyActive = true;
          n.bloomTimer -= dt;
          const progress = 1 - Math.max(0, n.bloomTimer) / n.bloomDuration;
          const ease = progress < 0.25 ? progress / 0.25 : progress > 0.78 ? (1 - progress) / 0.22 : 1;
          n.bloomRadius = n.maxBloom * Math.max(0, ease);

          // Ignite colliding drifting nodes
          for (const other of s.nodes) {
            if (other.state !== 'drift') continue;
            if (Math.hypot(other.x - n.x, other.y - n.y) <= n.bloomRadius + other.radius) {
              triggerNode(other, n.x, n.y, n.gen + 1);
            }
          }

          if (n.bloomTimer <= 0) {
            n.state = 'done';
            n.bloomRadius = 0;
          }
        }
      }

      for (let i = s.lasers.length - 1; i >= 0; i--) {
        s.lasers[i].life -= dt;
        if (s.lasers[i].life <= 0) s.lasers.splice(i, 1);
      }

      // Check cascade end
      if (s.phase === 'cascading' && !anyActive) {
        const nextTotal = s.totalScore + s.stageScore;
        setTotalScore(nextTotal);
        onReportScore(nextTotal, Math.round(s.chainCount * 4 + s.stageScore / 40));
        if (s.chainCount >= s.targetChains) {
          s.phase = 'cleared';
          setPhase('cleared');
          const picks = [...UPGRADES].sort(() => Math.random() - 0.5).slice(0, 3);
          setUpgradeDraft(picks);
          labAudio.playHarvest(true);
        } else {
          s.phase = 'failed';
          setPhase('failed');
          labAudio.playMiss();
        }
      }

      // Render Canvas
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#05060c';
      ctx.fillRect(0, 0, w, h);

      // Subtle hex dots
      ctx.fillStyle = 'rgba(0,240,255,0.08)';
      for (let gx = 40; gx < w; gx += 64) {
        for (let gy = 80; gy < h - 60; gy += 64) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      // Gravity wells
      for (const well of s.wells) {
        ctx.save();
        ctx.strokeStyle = 'rgba(192,132,252,0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        const g = ctx.createRadialGradient(well.x, well.y, 4, well.x, well.y, well.radius);
        g.addColorStop(0, 'rgba(192,132,252,0.35)');
        g.addColorStop(1, 'rgba(192,132,252,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Synapse constellation link lines (Order-from-Chaos visual payoff!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const n of s.nodes) {
        if (n.state !== 'drift' && n.parentX !== undefined && n.parentY !== undefined) {
          ctx.strokeStyle = n.color;
          ctx.globalAlpha = n.state === 'blooming' ? 0.58 : 0.14;
          ctx.lineWidth = n.state === 'blooming' ? 2 : 1;
          ctx.beginPath();
          ctx.moveTo(n.parentX, n.parentY);
          ctx.lineTo(n.x, n.y);
          ctx.stroke();
        }
      }

      // Prism Lasers
      for (const l of s.lasers) {
        ctx.strokeStyle = l.color;
        ctx.globalAlpha = Math.max(0, l.life / 0.4);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();
      }

      // Resonance Blooms
      for (const n of s.nodes) {
        if (n.state === 'blooming' && n.bloomRadius > 1) {
          const g = ctx.createRadialGradient(n.x, n.y, 2, n.x, n.y, n.bloomRadius);
          g.addColorStop(0, `${n.color}70`);
          g.addColorStop(0.65, `${n.color}25`);
          g.addColorStop(1, `${n.color}00`);
          ctx.globalAlpha = 1;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.bloomRadius, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = n.color;
          ctx.globalAlpha = 0.8;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.bloomRadius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Drifting Nodes
      for (const n of s.nodes) {
        if (n.state === 'done') continue;
        ctx.save();
        ctx.fillStyle = n.color;
        ctx.shadowColor = n.color;
        ctx.shadowBlur = n.state === 'blooming' ? 18 : 10;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Aiming preview ring
      if (s.phase === 'aim' && s.mouseX > 0) {
        const previewR = tool === 'gravity' ? 195 : 74 * (1 + (s.upgrades.radius ?? 0) * 0.22);
        ctx.save();
        ctx.strokeStyle = tool === 'gravity' ? 'rgba(192,132,252,0.75)' : 'rgba(0,240,255,0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(s.mouseX, s.mouseY, previewR, 0, Math.PI * 2);
        ctx.stroke();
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
  }, [onReportScore, spawnStage, tool]);

  const chooseUpgrade = (up: SynapseUpgrade) => {
    labAudio.playUi(true);
    const nextUpgrades = { ...upgrades, [up.id]: (upgrades[up.id] ?? 0) + 1 };
    setUpgrades(nextUpgrades);
    spawnStage(stage + 1, nextUpgrades);
  };

  const restartAll = () => {
    labAudio.playUi(true);
    setTotalScore(0);
    setUpgrades({});
    spawnStage(1, {});
  };

  return (
    <div className="relative w-full h-full overflow-hidden flex flex-col justify-between">
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          simRef.current.mouseX = e.clientX - rect.left;
          simRef.current.mouseY = e.clientY - rect.top;
        }}
        onMouseLeave={() => {
          simRef.current.mouseX = -999;
        }}
        onClick={(e) => handleCanvasClick(e.clientX, e.clientY)}
        className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
      />

      {/* Top HUD */}
      <div className="relative z-10 pointer-events-none px-4 pt-16 sm:pt-20 max-w-4xl w-full mx-auto">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/10 backdrop-blur-md">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">
              STAGE {stage} · {lang === 'ko' ? '목표 연쇄' : 'CHAIN GOAL'}
            </div>
            <div className="font-mono-num font-black text-base sm:text-xl text-cyan-300">
              {chainCount} / {targetChains}{' '}
              <span className="text-xs text-slate-500">({totalNodes})</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/10 backdrop-blur-md text-center">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">STAGE SCORE</div>
            <div className="font-mono-num font-black text-base sm:text-xl text-amber-300">
              +{stageScore.toLocaleString()}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/10 backdrop-blur-md text-right">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">TOTAL</div>
            <div className="font-mono-num font-black text-base sm:text-xl text-white">
              {(totalScore + (phase === 'cascading' ? stageScore : 0)).toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Catalyst Toolbar */}
      <div className="relative z-10 pb-5 px-4 flex flex-col items-center gap-2 pointer-events-none">
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <button
            onClick={() => setTool('ignite')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition cursor-pointer ${
              tool === 'ignite'
                ? 'bg-cyan-500/25 border-cyan-300 text-white shadow-[0_0_20px_rgba(0,240,255,0.35)]'
                : 'bg-slate-950/80 border-white/15 text-slate-400'
            }`}
          >
            <Zap className="w-4 h-4 text-cyan-300" />
            {lang === 'ko' ? '점화 스파크 (클릭)' : 'IGNITER SPARK'}
          </button>

          <button
            onClick={() => gravityLeft > 0 && setTool('gravity')}
            disabled={gravityLeft <= 0}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition ${
              tool === 'gravity'
                ? 'bg-fuchsia-500/25 border-fuchsia-300 text-white shadow-[0_0_20px_rgba(192,132,252,0.35)] cursor-pointer'
                : gravityLeft > 0
                ? 'bg-slate-950/80 border-white/15 text-fuchsia-200 hover:border-fuchsia-400/50 cursor-pointer'
                : 'bg-slate-950/50 border-slate-800 text-slate-600 cursor-not-allowed'
            }`}
          >
            <Magnet className="w-4 h-4" />
            {lang === 'ko' ? `중력 우물 (${gravityLeft})` : `GRAVITY WELL (${gravityLeft})`}
          </button>
        </div>

        <p className="text-[11px] text-slate-400 text-center">
          {lang === 'ko'
            ? '중력 우물로 입자를 끌어모은 뒤, 밀집된 순간 클릭 한 번으로 대연쇄 폭발을 일으키세요!'
            : 'Cluster particles with Gravity Wells, then click once to ignite a massive harmonic cascade!'}
        </p>
      </div>

      {/* Stage Clear Upgrade Draft */}
      {upgradeDraft && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="max-w-3xl w-full animate-pop-in">
            <div className="text-center mb-5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-300/50 text-cyan-200 text-xs font-black mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                {lang === 'ko' ? `${chainCount}연쇄 완벽 정렬!` : `${chainCount} CHAIN HARMONY!`}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-black text-white">
                {lang === 'ko' ? '촉매 진화 선택' : 'EVOLVE CATALYST'}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {upgradeDraft.map((up) => (
                <button
                  key={up.id}
                  onClick={() => chooseUpgrade(up)}
                  className="p-5 rounded-2xl bg-slate-900/95 border border-white/15 hover:border-cyan-300 text-left transition hover:-translate-y-1 cursor-pointer"
                >
                  <Sparkles className="w-6 h-6 mb-3" style={{ color: up.color }} />
                  <div className="font-display font-extrabold text-white text-base">{up.name[lang]}</div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">{up.desc[lang]}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Stage Failed Modal */}
      {phase === 'failed' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="max-w-md w-full rounded-3xl bg-slate-950 border border-rose-500/50 p-6 text-center animate-pop-in">
            <h3 className="font-display text-2xl sm:text-3xl font-black text-rose-400">
              {lang === 'ko' ? '연쇄 임계치 미달' : 'CASCADE FIZZLED'}
            </h3>
            <p className="text-sm text-slate-300 mt-2">
              {lang === 'ko'
                ? `${chainCount} / ${targetChains} 연쇄 — 아깝게 ${targetChains - chainCount}개 부족했습니다!`
                : `${chainCount} / ${targetChains} chains — just ${targetChains - chainCount} short!`}
            </p>
            <div className="my-5 p-4 rounded-2xl bg-slate-900 border border-white/10">
              <div className="text-[11px] text-slate-400">FINAL SCORE</div>
              <div className="font-mono-num text-3xl font-black text-white mt-1">
                {totalScore.toLocaleString()}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => spawnStage(stage, upgrades)}
                className="py-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-100 font-bold text-sm cursor-pointer"
              >
                {lang === 'ko' ? '이 스테이지 재시도' : 'RETRY STAGE'}
              </button>
              <button
                onClick={restartAll}
                className="py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {lang === 'ko' ? '처음부터' : 'NEW RUN'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
