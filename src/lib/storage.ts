export type GameId = 'entropy' | 'synapse' | 'phaselock' | 'parasite';
export type Lang = 'ko' | 'en';

export interface GameStat {
  bestScore: number;
  plays: number;
  dopaminePoints: number;
}

export interface LabProfile {
  lang: Lang;
  muted: boolean;
  totalDopamine: number;
  games: Record<GameId, GameStat>;
}

const KEY = 'ai_game_heaven_profile_v1';

const DEFAULT_PROFILE: LabProfile = {
  lang: 'ko',
  muted: false,
  totalDopamine: 0,
  games: {
    entropy: { bestScore: 0, plays: 0, dopaminePoints: 0 },
    synapse: { bestScore: 0, plays: 0, dopaminePoints: 0 },
    phaselock: { bestScore: 0, plays: 0, dopaminePoints: 0 },
    parasite: { bestScore: 0, plays: 0, dopaminePoints: 0 },
  },
};

export function loadProfile(): LabProfile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT_PROFILE);
    const parsed = JSON.parse(raw) as Partial<LabProfile>;
    return {
      ...structuredClone(DEFAULT_PROFILE),
      ...parsed,
      games: {
        entropy: { ...DEFAULT_PROFILE.games.entropy, ...(parsed.games?.entropy ?? {}) },
        synapse: { ...DEFAULT_PROFILE.games.synapse, ...(parsed.games?.synapse ?? {}) },
        phaselock: { ...DEFAULT_PROFILE.games.phaselock, ...(parsed.games?.phaselock ?? {}) },
        parasite: { ...DEFAULT_PROFILE.games.parasite, ...(parsed.games?.parasite ?? {}) },
      },
    };
  } catch {
    return structuredClone(DEFAULT_PROFILE);
  }
}

export function saveProfile(profile: LabProfile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function getMasteryRank(gameId: GameId, bestScore: number): string {
  const thresholds: Record<GameId, [number, number, number, number]> = {
    entropy: [1500, 8000, 35000, 150000],
    synapse: [2500, 12000, 50000, 200000],
    phaselock: [2000, 9000, 30000, 100000],
    parasite: [1000, 15000, 250000, 5000000],
  };
  const [b, a, s, ss] = thresholds[gameId];
  if (bestScore >= ss) return 'SS';
  if (bestScore >= s) return 'S';
  if (bestScore >= a) return 'A';
  if (bestScore >= b) return 'B';
  if (bestScore > 0) return 'C';
  return '—';
}

export function recordGameScore(
  profile: LabProfile,
  gameId: GameId,
  score: number,
  dopamineGain: number
): LabProfile {
  const cur = profile.games[gameId];
  const next: LabProfile = {
    ...profile,
    totalDopamine: profile.totalDopamine + Math.max(0, Math.round(dopamineGain)),
    games: {
      ...profile.games,
      [gameId]: {
        bestScore: Math.max(cur.bestScore, Math.round(score)),
        plays: cur.plays + 1,
        dopaminePoints: cur.dopaminePoints + Math.max(0, Math.round(dopamineGain)),
      },
    },
  };
  saveProfile(next);
  return next;
}
