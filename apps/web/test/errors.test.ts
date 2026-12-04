import { describe, expect, it } from 'vitest';
import { ErrorCode } from '@pph/shared';
import { ApiError, errorMessage } from '../src/api/client';
import { messageForCode } from '../src/lib/errors';

describe('server error code mapping (ticket 32)', () => {
  it('maps every known code to an English sentence', () => {
    for (const code of Object.values(ErrorCode)) {
      const m = messageForCode(code);
      expect(m).not.toMatch(/Something went wrong/);
      expect(m).not.toMatch(/[À-ỹ]/);
    }
  });
  it('ignores the server text and uses the English message', () => {
    expect(errorMessage(new ApiError(422, 'REASON_REQUIRED', 'Cần chọn lý do'))).toBe('Choose a reason first, because the task is overdue.');
    expect(errorMessage(new ApiError(422, 'HIGH_NEEDS_DEADLINE', 'Task Cao cần deadline'))).toMatch(/need a deadline/);
  });
  it('unknown codes get a generic message that includes the code', () => {
    expect(errorMessage(new ApiError(500, 'WEIRD_THING', 'x'))).toBe('Something went wrong (WEIRD_THING).');
  });
  it('includes the missing XP when known', () => {
    expect(messageForCode('INSUFFICIENT_XP', { missingXp: 40 })).toContain('40');
  });
});
