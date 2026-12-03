import greeting from './lines/greeting.json';
import idle_chatter from './lines/idle_chatter.json';
import clicked from './lines/clicked.json';

/** Trạng thái lời thoại của Sócc. Ticket 21 thêm các trạng thái sự kiện (session_start, task_done, ...). */
export type LineState = 'greeting' | 'idle_chatter' | 'clicked';
export type LineVars = { task?: string; xp?: number; level?: number; n?: number };

export const LINES: Record<LineState, string[]> = { greeting, idle_chatter, clicked };

const PLACEHOLDER = /\{(task|xp|level|n)\}/g;
const needs = (line: string): string[] => [...line.matchAll(PLACEHOLDER)].map((m) => m[1]!);

/** Thay {task}/{xp}/{level}/{n} bằng giá trị. */
export const fillLine = (line: string, vars: LineVars): string =>
  line.replace(PLACEHOLDER, (_m, k: keyof LineVars) => String(vars[k] ?? ''));

/**
 * Chọn ngẫu nhiên một câu của trạng thái: chỉ lấy câu mà mọi placeholder đều có giá trị, và không lặp câu vừa nói (`last`).
 * Trả về câu chưa điền (template) để bên gọi nhớ làm "câu vừa nói".
 */
export function pickLine(state: LineState, vars: LineVars, last: string | null, rng: () => number = Math.random): string | null {
  const usable = LINES[state].filter((l) => needs(l).every((k) => vars[k as keyof LineVars] !== undefined));
  const pool = usable.length > 1 ? usable.filter((l) => l !== last) : usable;
  if (pool.length === 0) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]!;
}
