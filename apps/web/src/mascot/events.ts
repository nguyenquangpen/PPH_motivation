import type { NotificationDto, TaskDto } from '@pph/shared';
import type { LineState, LineVars } from './lines';

/** Tâm trạng quyết định động tác: happy = chạy/nhảy + 🎉, alert = chạy + ⏰, sad = đau + 💧, talk = đứng nói. */
export type Mood = 'happy' | 'alert' | 'sad' | 'talk';
export type MascotEvent = { state: LineState; vars: LineVars; mood: Mood };
export const MOOD_ICON: Partial<Record<Mood, string>> = { happy: '🎉', alert: '⏰', sad: '💧' };

type Listener = (e: MascotEvent) => void;
const listeners = new Set<Listener>();
/** Kênh nhỏ để nơi khác trong app (vd. hoàn thành Task) báo cho Sócc; không có Sócc thì bỏ qua. */
export const mascotBus = {
  emit: (e: MascotEvent) => listeners.forEach((l) => l(e)),
  subscribe(l: Listener): () => void { listeners.add(l); return () => { listeners.delete(l); }; },
};

/** Hoàn thành Task: lấy tên và XP từ phản hồi hoàn thành (Task nhỏ vào Pool thì không có XP tức thì). */
export function eventFromCompletion(t: TaskDto): MascotEvent {
  const xp = t.expectedXp?.isSmall ? null : (t.xpReceived ?? t.expectedXp?.immediateXp ?? null);
  return { state: 'task_done', mood: 'happy', vars: { task: t.title, ...(xp != null && xp > 0 ? { xp } : {}) } };
}

const strip = (s: string, re: RegExp) => re.exec(s)?.[1]?.trim() || s;

/** Thông báo của Hub (kể cả silent) → sự kiện Sócc; null nếu Sócc không nói về loại này. */
export function eventFromNotification(n: NotificationDto): MascotEvent | null {
  switch (n.type) {
    case 'SESSION_START':
      return { state: 'session_start', mood: 'alert', vars: { task: strip(n.title, /^Đến giờ:\s*(.*?)\s*\(\d{1,2}:\d{2}[–-]\d{1,2}:\d{2}\)$/) } };
    case 'LEVEL_UP': {
      const level = Number(n.objectId ?? /(\d+)\s*$/.exec(n.title)?.[1]);
      return { state: 'level_up', mood: 'happy', vars: Number.isFinite(level) && level > 0 ? { level } : {} };
    }
    case 'MILESTONE_COMPLETED':
      return { state: 'milestone_goal_done', mood: 'happy', vars: { task: strip(n.title, /^Đạt Milestone\s+(.*)$/) } };
    case 'GOAL_REACHED_100':
      return { state: 'milestone_goal_done', mood: 'happy', vars: { task: strip(n.title, /^Goal\s+(.*?)\s+đã đạt mục tiêu/) } };
    case 'XP_PENALIZED': {
      const m = /^Bị trừ\s+(?:(\d+)\s*XP)?(?:\s*và\s*)?(?:[\d.,]+\s*₫)?:\s*(.*)$/.exec(n.title);
      return { state: 'penalty', mood: 'sad', vars: m ? { task: m[2]!, ...(m[1] ? { xp: Number(m[1]) } : {}) } : {} };
    }
    case 'LEVEL_DOWN': {
      const level = Number(n.objectId ?? /(\d+)\s*$/.exec(n.title)?.[1]);
      return { state: 'level_down', mood: 'sad', vars: Number.isFinite(level) && level > 0 ? { level } : {} };
    }
    default:
      return null;
  }
}
