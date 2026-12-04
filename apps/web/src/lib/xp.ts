import { taskXp, type ExpectedXp, type Priority, type XpLevel } from '@pph/shared';

/** XP rule v0.2: base XP by priority × Goal XP level (same function as the server). Duration does not matter. */
export const nominalXp = (priority: Priority, level: XpLevel): number => taskXp(priority, level);

export function expectedXp(priority: Priority, level: XpLevel): ExpectedXp {
  const n = nominalXp(priority, level);
  return { isSmall: false, nominalXp: n, immediateXp: n, poolContribution: 0 };
}

export const expectedXpLabel = (e: ExpectedXp): string => `${e.immediateXp} XP`;

/** Short rule reminder next to the priority picker. */
export const HIGH_RULE_HINT = 'High needs a deadline (max 3 per day).';

/** Small chip text, e.g. "XP: 10". */
export const xpChipLabel = (e: ExpectedXp): string => `XP: ${e.immediateXp}`;
