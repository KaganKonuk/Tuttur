import { AVATAR_IDS, type AvatarId } from '../types/game';
import { Avatar } from './Avatar';
import { AVATARS } from './avatars';

export function AvatarPicker({ value, onChange }: { value: AvatarId; onChange: (id: AvatarId) => void }) {
  return (
    <fieldset className="card">
      <legend className="sr-only">Avatar</legend>
      <p className="font-semibold" aria-hidden="true">Avatar</p>
      <div className="mt-3 grid grid-cols-5 gap-x-1 gap-y-4">
        {AVATAR_IDS.map((id) => (
          <label key={id} className="group flex cursor-pointer justify-center">
            <input type="radio" name="avatar" aria-label={AVATARS[id].label} className="peer sr-only" checked={value === id} onChange={() => onChange(id)} />
            <span className={`rounded-full transition-shadow peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-[#3b2016] ${value === id ? 'ring-4 ring-orange-600' : 'group-hover:ring-4 group-hover:ring-orange-200'}`}>
              <Avatar avatar={id} size="size-13 sm:size-18" />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
