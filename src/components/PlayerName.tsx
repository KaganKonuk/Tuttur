/** A nickname with "(sen)" after your own. Only the nickname is shortened, so the mark always stays readable. `className` sets the direction and alignment. */
export function PlayerName({ name, isMe, className = '' }: { name: string; isMe: boolean; className?: string }) {
  return (
    <span className={`flex min-w-0 ${className}`}>
      <span className="max-w-full min-w-0 truncate">{name}</span>{' '}
      {isMe && <span className="shrink-0">(sen)</span>}
    </span>
  );
}
