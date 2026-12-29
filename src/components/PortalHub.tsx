import React, { useEffect, useRef } from 'react';
import {
  Activity,
  Brain,
  Bug,
  Disc3,
  ExternalLink,
  Flame,
  Globe,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { getMasteryRank } from '../lib/storage';
import type { GameId, LabProfile } from '../lib/storage';

interface PortalHubProps {
  profile: LabProfile;
  onSelectGame: (id: GameId) => void;
  onToggleLang: () => void;
  onToggleMute: () => void;
}

const EXPERIMENTS: Array<{
  id: GameId;
  code: string;
  title: { ko: string; en: string };
  subtitle: { ko: string; en: string };
  hackTag: { ko: string; en: string };
  pitch: { ko: string; en: string };
  color: string;
  gradient: string;
  icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
}> = [
  {
    id: 'entropy',
    code: 'EXP-01',
    title: { ko: '임계점 수확', en: 'ENTROPY HARVEST' },
    subtitle: { ko: '실시간 붕괴 직전 치킨게임', en: 'Critical Meltdown Chicken Game' },
    hackTag: { ko: '보상 예측 오차 · 손실 회피', en: 'RPE · Loss Aversion' },
    pitch: {
      ko: '꾹 눌러 인공 태양의 배율을 폭증시키고, 붉게 떨리며 붕괴하기 0.2초 전에 손을 떼 임계 보너스를 챙기세요.',
      en: 'Hold to surge an unstable star to astronomical multipliers—release a split-second before meltdown.',
    },
    color: '#ffb800',
    gradient: 'from-amber-400/20 via-rose-500/10 to-transparent',
    icon: Flame,
  },
  {
    id: 'synapse',
    code: 'EXP-02',
    title: { ko: '시냅스 연쇄', en: 'SYNAPSE CASCADE' },
    subtitle: { ko: '단 한 번의 클릭으로 대연쇄 폭발', en: '1-Click Chaos-to-Mandala Chain' },
    hackTag: { ko: '패턴 완결 강박 · 레버리지', en: 'Order-from-Chaos · Leverage' },
    pitch: {
      ko: '중력 우물로 혼돈 입자를 끌어모은 뒤 단 한 번의 점화로 화면 전체를 빛나는 화음의 연쇄망으로 폭발시키세요.',
      en: 'Pull chaotic nodes with Gravity Wells and ignite a single spark into a 100+ harmonic constellation cascade.',
    },
    color: '#00f0ff',
    gradient: 'from-cyan-400/20 via-sky-500/10 to-transparent',
    icon: Zap,
  },
  {
    id: 'phaselock',
    code: 'EXP-03',
    title: { ko: '위상 포식자', en: 'PHASE LOCK' },
    subtitle: { ko: '불협화음 → 완벽 화음 최면 아케이드', en: 'Hypnotic Harmonic Entrainment' },
    hackTag: { ko: '청각-운동 동조 · 시간 왜곡', en: 'Entrainment · Trance Flow' },
    pitch: {
      ko: '거슬리게 어긋난 진동을 공명 게이트에 딱 맞추는 순간, 소음이 전율하는 화음으로 바뀌며 만다라가 폭발합니다.',
      en: 'Snap trembling dissonant rings into razor-sharp resonance to layer lush chords and shatter crystalline mandalas.',
    },
    color: '#c084fc',
    gradient: 'from-fuchsia-500/20 via-purple-500/10 to-transparent',
    icon: Disc3,
  },
  {
    id: 'parasite',
    code: 'EXP-04',
    title: { ko: '규칙 기생체', en: 'PARASITE ENGINE' },
    subtitle: { ko: 'UI 자체가 살아 움직이며 변이하는 샌드박스', en: 'Living Self-Mutating Meta-UI' },
    hackTag: { ko: '정보 격차 호기심 · 금기 파괴', en: 'Information Gap · Meta-Hack' },
    pitch: {
      ko: '버튼 하나로 시작하지만 점수가 중력에 쏟아지고, 기생 커서가 부화하며, 타이머와 에러 창마저 뜯어먹게 됩니다.',
      en: 'Starts with one button—then score digits fall to gravity, cursors hatch, and you literally eat the clock & popups.',
    },
    color: '#34d399',
    gradient: 'from-emerald-400/20 via-cyan-500/10 to-transparent',
    icon: Bug,
  },
];

export const PortalHub: React.FC<PortalHubProps> = ({
  profile,
  onSelectGame,
  onToggleLang,
  onToggleMute,
}) => {
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const lang = profile.lang;

  // Ambient live neural constellation canvas
  useEffect(() => {
    const canvas = bgRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    const nodes = Array.from({ length: 46 }).map(() => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 26,
      vy: (Math.random() - 0.5) * 26,
      color: ['#00f0ff', '#a855f7', '#ff2a85', '#ffb800'][Math.floor(Math.random() * 4)],
    }));

    let mx = -999;
    let my = -999;
    const onMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
    };
    window.addEventListener('mousemove', onMove);

    let raf = 0;
    const frame = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#05060c';
      ctx.fillRect(0, 0, w, h);

      for (const n of nodes) {
        n.x += n.vx * 0.016;
        n.y += n.vy * 0.016;
        if (n.x < 0 || n.x > w) n.vx *= -1;
        if (n.y < 0 || n.y > h) n.vy *= -1;
      }

      // Draw neural links
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
          if (d < 155) {
            ctx.strokeStyle = `rgba(0, 240, 255, ${(1 - d / 155) * 0.14})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }
        const md = Math.hypot(nodes[i].x - mx, nodes[i].y - my);
        if (md < 180) {
          ctx.strokeStyle = `rgba(255, 42, 133, ${(1 - md / 180) * 0.35})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(mx, my);
          ctx.stroke();
        }
      }

      for (const n of nodes) {
        ctx.fillStyle = n.color;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  // Determine dominant brain circuit
  const dominantId = (Object.keys(profile.games) as GameId[]).reduce((best, id) =>
    profile.games[id].dopaminePoints > profile.games[best].dopaminePoints ? id : best
  , 'entropy' as GameId);

  const diagnosisLabel: Record<GameId, { ko: string; en: string }> = {
    entropy: { ko: '임계점 아드레날린 중독형 (탐욕 치킨게임 취약)', en: 'Critical Adrenaline Seeker (RPE Vulnerable)' },
    synapse: { ko: '질서 창조·연쇄 폭발 중독형 (레버리지 쾌감 극대화)', en: 'Cascade Architect (Order-from-Chaos Lover)' },
    phaselock: { ko: '감각 동조·트랜스 몰입형 (공명 화음 최면 취약)', en: 'Harmonic Trance Diver (Entrainment Sensitive)' },
    parasite: { ko: '미지 호기심·규칙 해킹형 (메타 변이 탐색자)', en: 'Anomaly Hunter (Curiosity Gap Driven)' },
  };

  return (
    <div className="relative min-h-screen w-full overflow-y-auto">
      <canvas ref={bgRef} className="fixed inset-0 w-full h-full pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 flex flex-col min-h-screen justify-between">
        {/* Top Navigation */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-300">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-black text-base sm:text-lg text-white tracking-wider">
                AI 게임천국
              </div>
              <div className="text-[10px] tracking-[0.22em] text-cyan-300/80 uppercase">
                DOPAMINE LAB // NEURAL ARCADE
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-950/80 border border-fuchsia-400/35 backdrop-blur-md">
              <Activity className="w-4 h-4 text-fuchsia-400" />
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                {lang === 'ko' ? '도파민 지수' : 'DOPAMINE'}
              </span>
              <span className="font-mono-num font-black text-fuchsia-200 text-sm">
                {profile.totalDopamine.toLocaleString()}
              </span>
            </div>

            <a
              href="https://aether-surge-seven.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-cyan-400/30 text-cyan-200 text-xs font-bold backdrop-blur-md transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>AETHER SURGE</span>
              <ExternalLink className="w-3 h-3 opacity-70" />
            </a>

            <button
              onClick={onToggleLang}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-300" />
              {lang === 'ko' ? 'KR' : 'EN'}
            </button>

            <button
              onClick={onToggleMute}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/15 text-slate-200 cursor-pointer"
            >
              {profile.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
            </button>
          </div>
        </header>

        {/* Hero Section */}
        <section className="my-6 sm:my-8 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200 text-[11px] font-bold tracking-widest uppercase mb-3">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            {lang === 'ko'
              ? '인간 뇌의 도파민 취약점을 역설계한 4가지 실험'
              : '4 GAMES ENGINEERED FROM HUMAN DOPAMINE EXPLOITS'}
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-white to-fuchsia-400">
            AI GAME HEAVEN
          </h1>
          <p className="mt-2.5 text-slate-300/85 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            {lang === 'ko'
              ? '총 쏘고 카드 내는 기존 문법은 버렸습니다. 임계점 아드레날린, 혼돈→질서 연쇄 폭발, 위상 최면 공명, 살아 움직이는 메타 UI까지—지금까지 못 해본 4가지 감각을 바로 체험하세요.'
              : 'No recycled genres. Experience 4 unconventional sensory loops built directly around Reward Prediction Error, Order-from-Chaos Cascades, Phase Entrainment, and Self-Mutating Meta-UI.'}
          </p>
        </section>

        {/* 4 Experiment Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 mb-6">
          {EXPERIMENTS.map((exp) => {
            const Icon = exp.icon;
            const stat = profile.games[exp.id];
            const rank = getMasteryRank(exp.id, stat.bestScore);

            return (
              <button
                key={exp.id}
                onClick={() => onSelectGame(exp.id)}
                className="group relative text-left p-5 sm:p-6 rounded-3xl bg-slate-950/80 hover:bg-slate-900/90 border border-white/12 hover:border-cyan-300/60 backdrop-blur-md transition-all duration-200 hover:-translate-y-1 shadow-xl overflow-hidden cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${exp.gradient} opacity-50 group-hover:opacity-90 transition-opacity pointer-events-none`} />

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-[11px] font-extrabold px-2 py-0.5 rounded bg-white/10 text-slate-200">
                        {exp.code}
                      </span>
                      <span
                        className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border"
                        style={{
                          color: exp.color,
                          borderColor: `${exp.color}55`,
                          backgroundColor: `${exp.color}18`,
                        }}
                      >
                        {exp.hackTag[lang]}
                      </span>
                    </div>

                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-black text-sm border border-white/15 bg-slate-950/75"
                      style={{ color: rank !== '—' ? exp.color : '#64748b' }}
                    >
                      {rank}
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5 mb-3">
                    <div
                      className="w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 border border-white/15 transition-transform group-hover:scale-110"
                      style={{
                        background: `radial-gradient(circle, ${exp.color}38, rgba(5,6,12,0.92))`,
                        boxShadow: `0 0 24px ${exp.color}40`,
                      }}
                    >
                      <Icon className="w-6 h-6" style={{ color: exp.color }} />
                    </div>
                    <div>
                      <h2 className="font-display font-black text-xl sm:text-2xl text-white leading-tight">
                        {exp.title[lang]}
                      </h2>
                      <div className="text-xs font-semibold mt-0.5" style={{ color: exp.color }}>
                        {exp.subtitle[lang]}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed">
                    {exp.pitch[lang]}
                  </p>
                </div>

                <div className="relative z-10 pt-3.5 border-t border-white/10 flex items-center justify-between">
                  <div className="text-xs text-slate-400">
                    {lang === 'ko' ? '최고 기록: ' : 'BEST: '}
                    <span className="font-mono-num font-bold text-white">
                      {stat.bestScore.toLocaleString()}
                    </span>
                  </div>
                  <span
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl font-display font-extrabold text-xs tracking-wider text-slate-950 transition-transform group-hover:translate-x-0.5"
                    style={{ backgroundColor: exp.color }}
                  >
                    <Play className="w-3.5 h-3.5 fill-slate-950" />
                    {lang === 'ko' ? '실험 입장' : 'LAUNCH'}
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        {/* Neural Diagnosis Footer */}
        <footer className="p-4 rounded-2xl bg-slate-950/75 border border-white/10 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <Brain className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="text-slate-400">
              {lang === 'ko' ? 'AI 도파민 성향 분석:' : 'AI DOPAMINE PROFILE:'}
            </span>
            <span className="font-bold text-cyan-200">
              {profile.totalDopamine > 0
                ? diagnosisLabel[dominantId][lang]
                : lang === 'ko'
                ? '실험을 플레이하면 당신의 뇌 취약점이 분석됩니다'
                : 'Play any experiment to reveal your dominant brain exploit'}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 font-mono-num">
            AI GAME HEAVEN // 100% PROCEDURAL AUDIO & PHYSICS
          </div>
        </footer>
      </div>
    </div>
  );
};
