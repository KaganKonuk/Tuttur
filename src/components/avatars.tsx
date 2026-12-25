import type { ComponentType, ReactNode } from 'react';
import type { AvatarId } from '../types/game';

/** `Art` draws inside a 100x100 viewBox. The round frame comes from Avatar, never from the art. */
export type AvatarLook =
  | { kind: 'svg'; label: string; Art: ComponentType }
  | { kind: 'image'; label: string; src: string; Fallback: ComponentType };

const INK = '#4a2a1c';

function Prototype({ ground, shirt, hair }: { ground: string; shirt: string; hair: ReactNode }) {
  return (
    <>
      <rect width="100" height="100" fill={ground} />
      <path d="M14 104 Q16 76 50 76 Q84 76 86 104 Z" fill={shirt} />
      <path d="M43 64 H57 V78 Q50 84 43 78 Z" fill="#e8a880" />
      <ellipse cx="50" cy="48" rx="20" ry="23" fill="#f7c39c" />
      {hair}
      <g fill="#3b2016"><circle cx="42" cy="50" r="2.4" /><circle cx="58" cy="50" r="2.4" /></g>
      <path d="M43 59 Q50 65 57 59" fill="none" stroke="#3b2016" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

const Female = () => (
  <Prototype
    ground="#ffe3a8"
    shirt="#ef6f4e"
    hair={<path d="M22 78 V44 Q22 14 50 14 Q78 14 78 44 V78 H66 V44 Q50 42 42 30 Q38 42 34 46 V78 Z" fill="#4a2c20" />}
  />
);

const Male = () => (
  <Prototype
    ground="#cfe5f1"
    shirt="#4d88b8"
    hair={<path d="M29 46 Q24 16 52 16 Q76 16 71 46 Q66 34 60 32 Q44 38 35 32 Q31 38 29 46 Z" fill="#8a5230" />}
  />
);

interface PersonProps {
  ground: string;
  skin: string;
  shade: string;
  top: string;
  brow: string;
  /** Behind the head, e.g. long hair or a hood. */
  back?: ReactNode;
  /** On the clothes, under the face. */
  clothes?: ReactNode;
  /** Over the face: fringe, hat, glasses. */
  children: ReactNode;
}

/** Shared outlined bust, so every new avatar has the same proportions and line weight. */
function Person({ ground, skin, shade, top, brow, back, clothes, children }: PersonProps) {
  return (
    <>
      <rect width="100" height="100" fill={ground} />
      <g stroke={INK} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
        {back}
        <path d="M12 106 Q12 82 40 78 H60 Q88 82 88 106 Z" fill={top} />
        <path d="M42.5 66 V78 Q50 86 57.5 78 V66 Z" fill={shade} />
        {clothes}
        <circle cx="30.5" cy="51" r="4.6" fill={skin} />
        <circle cx="69.5" cy="51" r="4.6" fill={skin} />
        <path d="M31 44 Q31 72 50 74 Q69 72 69 44 Q69 25 50 25 Q31 25 31 44 Z" fill={skin} />
      </g>
      <g fill="#ef7d62" opacity=".35"><circle cx="37.5" cy="59" r="3.6" /><circle cx="62.5" cy="59" r="3.6" /></g>
      <g fill="none" strokeLinecap="round">
        <path d="M38 45.5 Q42 43 46 45 M54 45 Q58 43 62 45.5" stroke={brow} strokeWidth="2.4" />
        <path d="M50 54 Q48.4 58 51 58" stroke={INK} strokeOpacity=".55" strokeWidth="1.7" />
        <path d="M44 63.5 Q50 68.5 56 63.5" stroke={INK} strokeWidth="2.5" />
      </g>
      <g fill={INK}><circle cx="42" cy="51.5" r="2.5" /><circle cx="58" cy="51.5" r="2.5" /></g>
      <g stroke={INK} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">{children}</g>
    </>
  );
}

const CURLS = [[31, 42, 6], [33, 33, 7.5], [41, 26, 8.5], [51, 23, 9], [61, 26, 8.5], [67, 33, 7.5], [69, 42, 6]] as const;

function CurlyGlasses() {
  return (
    <Person ground="#d5ead0" skin="#d99a6c" shade="#bd7d52" top="#f2ae3c" brow="#33201a">
      {CURLS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#33201a" />)}
      <g stroke="none" fill="#5a3a2c">{CURLS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r * 0.55} />)}</g>
      <g fill="#fff" fillOpacity=".3" strokeWidth="2.5">
        <circle cx="41.5" cy="51.5" r="7" />
        <circle cx="58.5" cy="51.5" r="7" />
        <path d="M48.5 51 Q50 49.5 51.5 51 M34.5 50.5 L31 49.5 M65.5 50.5 L69 49.5" fill="none" />
      </g>
    </Person>
  );
}

function BunSweater() {
  return (
    <Person
      ground="#fbd9cf" skin="#f7c39c" shade="#e8a880" top="#c9573c" brow="#8a4a26"
      back={<circle cx="50" cy="15" r="9.5" fill="#a85c30" />}
      clothes={
        <>
          <path d="M39 75 Q50 81 61 75 L63 84 Q50 91 37 84 Z" fill="#e07a5c" />
          <path d="M44 79 V86 M50 80 V87.5 M56 79 V86" fill="none" strokeWidth="1.6" />
        </>
      }
    >
      <path d="M30 47 Q27 21 50 21 Q73 21 70 47 Q66 34 50 32 Q34 34 30 47 Z" fill="#a85c30" />
      <path d="M43 20.5 Q50 25 57 20.5" fill="none" strokeWidth="2.2" />
    </Person>
  );
}

function BeanieHoodie() {
  return (
    <Person
      ground="#cfe5f1" skin="#f3b98f" shade="#dd9d74" top="#6f8f5f" brow="#5a3522"
      back={<path d="M25 90 Q23 66 50 66 Q77 66 75 90 Z" fill="#56734a" />}
      clothes={<path d="M43 84 V95 M57 84 V95" fill="none" stroke="#fff3e2" strokeWidth="2.6" />}
    >
      <path d="M31 40 Q29 49 32.5 53 Q35 47 36 41 Z M69 40 Q71 49 67.5 53 Q65 47 64 41 Z" fill="#5a3522" strokeWidth="2.2" />
      <path d="M30 37 Q28 13 50 13 Q72 13 70 37 Z" fill="#e58a2f" />
      <path d="M42 16 Q39 25 39.5 32 M58 16 Q61 25 60.5 32 M50 14 V32" fill="none" strokeWidth="1.6" />
      <rect x="27" y="31.5" width="46" height="10" rx="4.5" fill="#f6b45c" />
    </Person>
  );
}

function BobEarrings() {
  return (
    <Person
      ground="#ffe3a8" skin="#f9cfae" shade="#eab08c" top="#4f8f8b" brow="#2c1d1a"
      back={<path d="M25 70 Q17 18 50 17 Q83 18 75 70 Q67 75 61 69 H39 Q33 75 25 70 Z" fill="#3a2622" />}
    >
      <path d="M30 48 Q27 21 50 21 Q73 21 70 48 Q68 41 66 38 Q50 42 34 38 Q32 41 30 48 Z" fill="#3a2622" />
      <g fill="#ffcf4a" strokeWidth="1.8"><circle cx="29.5" cy="60" r="3.3" /><circle cx="70.5" cy="60" r="3.3" /></g>
    </Person>
  );
}

function WavyScarf() {
  return (
    <Person
      ground="#e4dcf1" skin="#c98a5e" shade="#ad7048" top="#8b5a78" brow="#4a2618"
      back={<path d="M29 32 Q17 42 24 53 Q15 63 22 73 Q18 85 31 89 H69 Q82 85 78 73 Q85 63 76 53 Q83 42 71 32 Q66 16 50 16 Q34 16 29 32 Z" fill="#6b3a22" />}
      clothes={
        <>
          <path d="M57 86 L68 83 L71 104 H59 Z" fill="#f2ae3c" />
          <path d="M33 77 Q50 84 67 77 Q71 82 68 87 Q50 96 32 87 Q29 82 33 77 Z" fill="#f2ae3c" />
          <path d="M42 81.5 L40.5 90 M58 81.5 L59.5 90" fill="none" strokeWidth="1.8" />
        </>
      }
    >
      <path d="M30 50 Q25 21 50 21 Q75 21 70 50 Q68 38 50 29 Q32 38 30 50 Z" fill="#6b3a22" />
    </Person>
  );
}

function BuzzSporty() {
  return (
    <Person
      ground="#fbe0b8" skin="#9c6240" shade="#7f4c30" top="#fffaf2" brow="#24140f"
      clothes={
        <>
          <path d="M40 78 Q50 91 60 78" fill="none" stroke="#d1492e" strokeWidth="4" />
          <path d="M22 85 L27 104 M78 85 L73 104" fill="none" stroke="#d1492e" strokeWidth="4" />
        </>
      }
    >
      <path d="M31 45 Q28 23 50 23 Q72 23 69 45 L66.5 37 Q50 30 33.5 37 Z" fill="#2c1a14" />
    </Person>
  );
}

function SidePartFreckles() {
  return (
    <Person
      ground="#cfe8dc" skin="#fbd3b4" shade="#ecb393" top="#4d78a8" brow="#a5501f"
      clothes={<path d="M42 77 L50 87 L40 92 L34 80 Z M58 77 L50 87 L60 92 L66 80 Z" fill="#fff3e2" strokeWidth="2.4" />}
    >
      <path d="M30 48 Q24 24 40 20 Q74 12 70 48 Q68 38 63 34 Q48 36 40 27 Q38 37 30 48 Z" fill="#cf6a2c" />
      <path d="M40 27 Q39 23 41 20.5" fill="none" strokeWidth="2" />
      <g stroke="none" fill="#b9683c">
        {[[36, 57], [39.5, 59.5], [42.5, 57], [57.5, 57], [60.5, 59.5], [64, 57]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.05" />)}
      </g>
    </Person>
  );
}

/** Shown if Claude's picture cannot load. Claude's own design: a speech bubble with a face, being made of words, and a spark for the moment two of them meet. */
function ClaudeBubble() {
  return (
    <>
      <rect width="100" height="100" fill="#fdebd3" />
      <g stroke={INK} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M50 24 C71 24 82 36 82 52 C82 68 70 78 51 78 Q45 78 40 77 Q33 85 23 86 Q29 79 29 72 C22 67 18 60 18 52 C18 36 29 24 50 24 Z" fill="#d97757" />
        <path d="M76 9 Q78 18 87 20 Q78 22 76 31 Q74 22 65 20 Q74 18 76 9 Z" fill="#ffc94d" strokeWidth="2.2" />
      </g>
      <g fill="#b9472e" opacity=".45"><circle cx="33" cy="58" r="4" /><circle cx="67" cy="58" r="4" /></g>
      <g fill={INK}><circle cx="39" cy="49" r="3.4" /><circle cx="61" cy="49" r="3.4" /></g>
      <g fill="#fff"><circle cx="40.2" cy="47.8" r="1.1" /><circle cx="62.2" cy="47.8" r="1.1" /></g>
      <path d="M41 59.5 Q50 67 59 59.5" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
    </>
  );
}

/** One entry per AvatarId; the type checker insists on it. */
export const AVATARS: Record<AvatarId, AvatarLook> = {
  female: { kind: 'svg', label: 'Kadın', Art: Female },
  male: { kind: 'svg', label: 'Erkek', Art: Male },
  curly: { kind: 'svg', label: 'Gözlüklü', Art: CurlyGlasses },
  bun: { kind: 'svg', label: 'Topuzlu', Art: BunSweater },
  beanie: { kind: 'svg', label: 'Bereli', Art: BeanieHoodie },
  bob: { kind: 'svg', label: 'Küpeli', Art: BobEarrings },
  wavy: { kind: 'svg', label: 'Atkılı', Art: WavyScarf },
  buzz: { kind: 'svg', label: 'Sporcu', Art: BuzzSporty },
  freckles: { kind: 'svg', label: 'Çilli', Art: SidePartFreckles },
  custom: { kind: 'image', label: 'Özel', src: '/avatars/custom-user.webp', Fallback: Male },
  'friend-fener': { kind: 'image', label: 'Fenerli Dost', src: '/avatars/friend-fener.webp', Fallback: Male },
  'claude-ai': { kind: 'image', label: 'Claude AI', src: '/avatars/claude-ai.webp', Fallback: ClaudeBubble },
  'friend-curly': { kind: 'image', label: 'Kıvırcık Dost', src: '/avatars/friend-curly.webp', Fallback: CurlyGlasses },
  'friend-glasses': { kind: 'image', label: 'Gözlüklü Dost', src: '/avatars/friend-glasses.webp', Fallback: Male },
};
