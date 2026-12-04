import { describe, expect, it } from 'vitest';
import { xpSentence } from '../src/lib/xpSentence';

const tx = (type: any, lifetimeDelta: number, spendableDelta: number, sourceTitle: string | null, sourceType: any = 'TASK') =>
  xpSentence({ type, lifetimeDelta, spendableDelta, sourceType, sourceTitle });

describe('xpSentence', () => {
  it('builds Done / Missed / Undo / Redeemed sentences', () => {
    expect(tx('TASK_REWARD', 15, 15, 'Grammar').full).toBe('Done: Grammar +15');
    expect(tx('PENALTY', -10, -10, 'Read 20 pages').full).toBe('Missed: Read 20 pages −10');
    expect(tx('REWARD_REVERSAL', -15, -15, 'Grammar').full).toBe('Undo: Grammar');
    expect(tx('REDEEM', 0, -50, 'Coffee', 'REDEMPTION').full).toBe('Redeemed: Coffee');
  });
  it('uses the spendable delta when lifetime does not move, and a fallback name without a title', () => {
    expect(tx('REDEEM', 0, -50, 'Coffee', 'REDEMPTION').delta).toBe(-50);
    expect(tx('TASK_REWARD', 8, 8, null).text).toBe('Done: Task');
    expect(tx('GOAL_REWARD', 100, 100, 'N3', 'GOAL').full).toBe('Goal reached: N3 +100');
  });
});
