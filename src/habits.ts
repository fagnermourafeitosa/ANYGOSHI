// A small, fading preference per part of the day. No pointer paths or timestamps.
export const games = ['left', 'right', 'rhythm', 'firefly'] as const;
export type Game = typeof games[number];
export type Habits = Record<Game, number>[];

export function period(hour: number): number {
  return hour < 6 || hour >= 22 ? 3 : hour < 12 ? 0 : hour < 18 ? 1 : 2;
}

export function readHabits(raw: unknown): Habits {
  return Array.from({ length: 4 }, (_, i) => {
    const row = Array.isArray(raw) ? raw[i] : undefined;
    const score = (game: Game) => Number.isFinite(row?.[game]) ? Math.min(12, Math.max(0, row[game])) : 0;
    return { left: score('left'), right: score('right'), rhythm: score('rhythm'), firefly: score('firefly') };
  });
}

export function reinforce(habits: Habits, game: Game, hour: number): void {
  const scores = habits[period(hour)];
  for (const key of games) scores[key] = scores[key] * 0.88 + Number(key === game);
}

export function favorite(habits: Habits, hour: number): Game | undefined {
  const scores = habits[period(hour)];
  const best = games.reduce((a, b) => scores[b] > scores[a] ? b : a);
  return scores[best] > 1.7 ? best : undefined;
}
