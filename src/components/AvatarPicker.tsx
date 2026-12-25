import { AVATAR_IDS, type AvatarId } from '../types/game';
import { Avatar } from './Avatar';
import { AVATARS } from './avatars';

const COLUMNS = 5;
/** Avatars left over in the last row. Every avatar spans two of ten tracks, so a short row can be centered. */
const REST = AVATAR_IDS.length % COLUMNS;

export function AvatarPicker({ value, onChange }: { value: AvatarId; onChange: (id: AvatarId) => void }) {
  return (
    <fieldset className="card">
      <legend className="sr-only">Avatar</legend>
      <p className="font-semibold" aria-hidden="true">Avatar</p>
      <div className="mt-3 grid grid-cols-10 gap-x-1 gap-y-4">
        {AVATAR_IDS.map((id, i) => (
          <label
            key={id}
            className="group col-span-2 flex cursor-pointer justify-center"
            style={REST > 0 && i === AVATAR_IDS.length - REST ? { gridColumnStart: COLUMNS - REST + 1 } : undefined}
          >
            <input type="radio" name="avatar" aria-label={AVATARS[id].label} className="peer sr-only" checked={value === id} onChange={() => onChange(id)} />
            <span className={`rounded-full transition-shadow peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-fg ${value === id ? 'ring-4 ring-accent' : 'group-hover:ring-4 group-hover:ring-line'}`}>
              <Avatar avatar={id} active={value === id} size="size-13 sm:size-18" />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
