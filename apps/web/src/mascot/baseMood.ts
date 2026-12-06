/** Persistent (base) mood of the mascot, derived from real task data. Event moods (4.5 s bubbles) and Death override it. */
export type BaseMood = 'hurt' | 'run' | 'idle';

/** Hurt while anything is overdue; else Run when today has tasks and all are done; else Idle (also on days with no tasks). */
export function chooseBaseMood(overdue: number, doneToday: number, totalToday: number): BaseMood {
  if (overdue > 0) return 'hurt';
  if (totalToday > 0 && doneToday >= totalToday) return 'run';
  return 'idle';
}

export const WALK_MIN_MS = 2 * 60_000;
export const WALK_MAX_MS = 5 * 60_000;
export const WALK_FOR_MS = 4_000;
export const DEATH_ANIM_MS = 800;
export const DEATH_HOLD_MS = 1_500;
export const DEATH_TOTAL_MS = DEATH_ANIM_MS + DEATH_HOLD_MS;

/** Random delay before the next Idle walk (2-5 minutes). */
export const nextWalkDelay = (rng: () => number = Math.random): number => WALK_MIN_MS + rng() * (WALK_MAX_MS - WALK_MIN_MS);
