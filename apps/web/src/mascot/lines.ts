import greeting from './lines/greeting.json';
import idle_chatter from './lines/idle_chatter.json';
import clicked from './lines/clicked.json';
import session_start from './lines/session_start.json';
import task_done from './lines/task_done.json';
import overdue from './lines/overdue.json';
import milestone_goal_done from './lines/milestone_goal_done.json';
import level_up from './lines/level_up.json';
import penalty from './lines/penalty.json';
import level_down from './lines/level_down.json';

/** Trạng thái lời thoại của Sócc. */
export type LineState = 'greeting' | 'idle_chatter' | 'clicked' | 'session_start' | 'task_done' | 'overdue' | 'milestone_goal_done' | 'level_up' | 'penalty' | 'level_down';
export type LineVars = { task?: string; xp?: number; level?: number; n?: number; name?: string };
/** Tên mặc định khi chưa có Cài đặt. */
export const DEFAULT_MASCOT_NAME = 'Sócc';

export const LINES: Record<LineState, string[]> = {
  greeting, idle_chatter, clicked, session_start, task_done, overdue, milestone_goal_done, level_up, penalty, level_down,
};

const PLACEHOLDER = /\{(task|xp|level|n|name)\}/g;
// {name} luôn có giá trị (mặc định Sócc) nên không làm câu bị loại
const needs = (line: string): string[] => [...line.matchAll(PLACEHOLDER)].map((m) => m[1]!).filter((k) => k !== 'name');

/** Thay {task}/{xp}/{level}/{n}/{name} bằng giá trị. */
export const fillLine = (line: string, vars: LineVars): string =>
  line.replace(PLACEHOLDER, (_m, k: keyof LineVars) => String(k === 'name' ? vars.name ?? DEFAULT_MASCOT_NAME : vars[k] ?? ''));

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
