/**
 * Original poster-style artwork for the home course cards, each nodding to a print tradition
 * from that language's world (nothing here copies a real poster, cover or logo):
 *  - Spanish  → 1920s avant-garde posters: cream stock, a red diagonal, a black wedge
 *  - Japanese → post-war Japanese type posters: a big red sun, heavy black kanji, vertical kana
 *  - French   → mid-century French print: deep blue with a burst of pink, yellow and white rays
 *  - English  → classic paperbacks: two coloured bands framing a cream title panel
 */
import type { CourseId } from './HomeView';

const SERIF = "Georgia, 'Times New Roman', serif";
const HEAVY = "'Nunito', 'Hiragino Sans', 'Noto Sans JP', system-ui, sans-serif";

export interface Poster {
  /** Colour for the course name and word count printed on top of the art. */
  textColor: string;
  art: React.ReactNode;
}

function spanish(): Poster {
  return {
    textColor: '#1b1b1b',
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill="#EFE4CC" />
        <polygon points="290,0 400,0 400,92" fill="#1b1b1b" />
        <polygon points="150,250 232,250 400,118 400,44" fill="#D3261C" />
        <text
          x="300"
          y="166"
          fontSize="13"
          fontWeight="800"
          letterSpacing="4"
          fill="#EFE4CC"
          fontFamily={HEAVY}
          transform="rotate(-38 300 166)"
        >
          A1 — C2
        </text>
        <text x="30" y="128" fontSize="138" fontWeight="900" fill="#1b1b1b" fontFamily={HEAVY}>
          ñ
        </text>
        <rect x="30" y="152" width="110" height="5" fill="#1b1b1b" />
        <circle cx="160" cy="154.5" r="6" fill="#D3261C" />
      </svg>
    ),
  };
}

function japanese(): Poster {
  return {
    textColor: '#161616',
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill="#F1ECE2" />
        <circle cx="282" cy="104" r="86" fill="#C8281E" />
        <text x="196" y="182" fontSize="150" fontWeight="900" fill="#161616" fontFamily={HEAVY}>
          語
        </text>
        <rect x="26" y="26" width="7" height="104" fill="#161616" />
        <rect x="39" y="26" width="2.5" height="104" fill="#161616" />
        {['ニ', 'ホ', 'ン', 'ゴ'].map((ch, i) => (
          <text key={ch} x="381" y={44 + i * 19} fontSize="15" fontWeight="800" textAnchor="middle" fill="#161616" fontFamily={HEAVY}>
            {ch}
          </text>
        ))}
      </svg>
    ),
  };
}

function french(): Poster {
  const cx = 300;
  const cy = 92;
  const colours = ['#EE5A8F', '#F3D34A', '#F6F1E7'];
  // Rays fan out to the right and upward only, keeping the left side clear for the letter and title
  const angles = [-100, -82, -66, -50, -36, -22, -8, 6, 20, 34, 50, 66, 84];
  const rays = angles.map((deg, i) => {
    const spread = i % 3 === 1 ? 2.2 : 3.6;
    const a1 = ((deg - spread) * Math.PI) / 180;
    const a2 = ((deg + spread) * Math.PI) / 180;
    const r = i % 2 === 0 ? 300 : 210;
    return {
      points: `${cx},${cy} ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} ${cx + r * Math.cos(a2)},${cy + r * Math.sin(a2)}`,
      fill: colours[i % colours.length],
    };
  });
  return {
    textColor: '#F6F1E7',
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill="#1E3F7A" />
        {rays.map((ray, i) => (
          <polygon key={i} points={ray.points} fill={ray.fill} opacity={0.92} />
        ))}
        <circle cx={cx} cy={cy} r="7" fill="#F6F1E7" />
        <text x="30" y="132" fontSize="138" fontWeight="700" fill="#F6F1E7" fontFamily={SERIF}>
          é
        </text>
      </svg>
    ),
  };
}

function english(): Poster {
  return {
    textColor: '#ffffff',
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill="#E27A2E" />
        <rect y="60" width="400" height="124" fill="#F3EAD6" />
        <line x1="40" y1="74" x2="360" y2="74" stroke="#1a1a1a" strokeWidth="1.5" />
        <line x1="40" y1="170" x2="360" y2="170" stroke="#1a1a1a" strokeWidth="1.5" />
        <text x="200" y="38" fontSize="12" fontWeight="800" letterSpacing="5" textAnchor="middle" fill="#ffffff" fontFamily={HEAVY}>
          OSMO · ENGLISH
        </text>
        <text x="200" y="152" fontSize="86" fontWeight="700" textAnchor="middle" fill="#1a1a1a" fontFamily={SERIF}>
          Aa
        </text>
      </svg>
    ),
  };
}

export const COURSE_POSTERS: Record<CourseId, () => Poster> = {
  es: spanish,
  ja: japanese,
  fr: french,
  en: english,
};
