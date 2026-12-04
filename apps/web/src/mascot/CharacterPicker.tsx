import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { MASCOT_ANIMALS, MASCOT_NAME_MAX, type MascotAnimal, type Settings } from '@pph/shared';
import { api } from '../api/endpoints';
import { useInvalidate } from '../api/queries';
import { ErrorText, useToast } from '../components/ui';
import { ANIMALS } from './animals';
import { FoxPlaceholder } from './FoxPlaceholder';
import { SpriteView } from './SpriteView';
import { useSprite } from './useSprite';

const PREVIEW = 64;

function AnimalCard({ animal, selected, busy, onPick }: { animal: MascotAnimal; selected: boolean; busy: boolean; onPick: () => void }) {
  const sheet = useSprite(animal, 'Idle');
  // Cáo luôn dùng được (có hình tạm); các con khác cần có file sprite Idle, không thì hiện mờ
  const available = sheet !== null || animal === 'fox';
  const label = ANIMALS[animal].label;
  return (
    <button
      type="button" role="radio" aria-checked={selected} aria-disabled={!available || busy} aria-label={label}
      title={available ? label : `${label}: sprite file missing (see public/mascot/README.md)`}
      onClick={() => { if (available && !busy && !selected) onPick(); }}
      className={`flex w-24 flex-col items-center gap-1 rounded-xl border p-2 text-sm ${selected ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950' : 'border-slate-200 dark:border-slate-700'} ${available ? '' : 'cursor-not-allowed opacity-40'}`}
    >
      <span style={{ width: PREVIEW, height: PREVIEW }} className="block overflow-hidden">
        {sheet ? <SpriteView sheet={sheet} size={PREVIEW} testId={`animal-sprite-${animal}`} /> : <FoxPlaceholder size={PREVIEW} />}
      </span>
      <span aria-hidden>{label}</span>
    </button>
  );
}

/** Chọn nhân vật (5 con CraftPix) và đặt tên; lưu rồi làm mới Cài đặt nên Sócc trên màn hình đổi ngay. */
export function CharacterPicker({ settings }: { settings: Settings }) {
  const inv = useInvalidate();
  const toast = useToast();
  const [name, setName] = useState(settings.mascotName);
  const [nameError, setNameError] = useState<string | null>(null);
  useEffect(() => setName(settings.mascotName), [settings.mascotName]);
  const save = useMutation({
    mutationFn: (b: { mascotAnimal?: MascotAnimal; mascotName?: string }) => api.updateSettings(b),
    onSuccess: (_d, b) => { toast(b.mascotName ? 'Character renamed' : 'Character changed'); return inv(['settings']); },
  });
  const trimmed = name.trim();
  const saveName = () => {
    if (!trimmed) { setNameError('Name cannot be empty'); return; }
    setNameError(null);
    if (trimmed !== settings.mascotName) save.mutate({ mascotName: trimmed });
  };
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Choose character" className="flex flex-wrap gap-2">
        {MASCOT_ANIMALS.map((a) => (
          <AnimalCard key={a} animal={a} selected={settings.mascotAnimal === a} busy={save.isPending} onPick={() => save.mutate({ mascotAnimal: a })} />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="mascot-name" className="w-48 text-sm font-medium">Character name</label>
        <input
          id="mascot-name" value={name} maxLength={MASCOT_NAME_MAX}
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') saveName(); }}
        />
        <button type="button" className="btn-ghost" disabled={save.isPending} onClick={saveName}>Save name</button>
      </div>
      <p className="text-xs muted">The character’s lines use this name. Animals without a sprite file are dimmed.</p>
      {nameError && <p role="alert" className="text-xs text-red-600">{nameError}</p>}
      <ErrorText error={save.error} />
    </div>
  );
}
