import type { MascotAnimal } from '@pph/shared';
import type { Mood } from './events';

/** Trạng thái hiển thị của nhân vật: vui/buồn/nói/đi. (alert của Mood dùng chung động tác với happy.) */
export type SpriteState = 'happy' | 'sad' | 'talk' | 'walk' | 'hurt' | 'run' | 'death';

type AnimalInfo = {
  label: string;
  /** Mỗi trạng thái → danh sách hậu tố file sprite thử lần lượt (đúng chữ hoa/thường của file CraftPix). */
  states: Record<SpriteState, string[]>;
};

const STANDARD: AnimalInfo['states'] = { happy: ['Run', 'Walk'], sad: ['Hurt'], talk: ['Idle'], walk: ['Walk'], hurt: ['Hurt'], run: ['Run', 'Walk'], death: ['Death'] };

/** Bảng ánh xạ riêng từng con; mọi chuỗi đều có Idle ở cuối làm chỗ dựa (xem moodAnims). */
export const ANIMALS: Record<MascotAnimal, AnimalInfo> = {
  fox: { label: 'Fox', states: { ...STANDARD, walk: ['walk', 'Run'] } }, // file Cáo đi bộ viết thường: Fox_walk
  hare: { label: 'Hare', states: STANDARD },
  deer: { label: 'Deer', states: STANDARD },
  boar: { label: 'Boar', states: STANDARD },
  black_grouse: { label: 'Black grouse', states: { happy: ['Flight', 'Walk'], sad: ['Hurt'], talk: ['Idle'], walk: ['Walk', 'Flight'], hurt: ['Hurt'], run: ['Flight', 'Walk'], death: ['Death'] } }, // không có Run
};

const SPRITE_STATE: Record<Mood, SpriteState> = { happy: 'happy', alert: 'happy', sad: 'sad', talk: 'talk' };
export const spriteStateOf = (m: Mood | SpriteState): SpriteState => (m in SPRITE_STATE ? SPRITE_STATE[m as Mood] : (m as SpriteState));

/** Danh sách động tác thử lần lượt cho trạng thái; cuối cùng luôn là Idle. */
export function moodAnims(animal: MascotAnimal, state: Mood | SpriteState): string[] {
  const list = ANIMALS[animal].states[spriteStateOf(state)];
  return list.includes('Idle') ? list : [...list, 'Idle'];
}
