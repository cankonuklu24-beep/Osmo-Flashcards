/**
 * Original poster-style artwork for the home course cards, each nodding to a print tradition
 * from that language's world (nothing here copies a real poster, cover or logo):
 *  - Spanish  → 1920s avant-garde posters: cream stock, a red diagonal, a black wedge
 *  - Japanese → post-war Japanese type posters: a big red sun, heavy black kanji, vertical kana
 *  - French   → mid-century French print: deep blue with a burst of pink, yellow and white rays
 *  - English  → classic paperbacks: two coloured bands framing a cream title panel
 *  - Kanji    → a calligraphy practice sheet: indigo paper, practice squares, a red seal
 *  - Radicals → a "how it's built" diagram: one kanji pulled apart into its pieces
 *  - German   → 1920s geometric school prints: primary circle, square and bar on off-white
 *  - Italian  → mid-century travel-poster colour: terracotta sun over green stripes
 *  - Portuguese → blue-and-white tiles (azulejos) as a simple repeating pattern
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
        <rect y="46" width="400" height="104" fill="#F3EAD6" />
        <line x1="40" y1="58" x2="360" y2="58" stroke="#1a1a1a" strokeWidth="1.5" />
        <line x1="40" y1="138" x2="360" y2="138" stroke="#1a1a1a" strokeWidth="1.5" />
        <text x="200" y="30" fontSize="12" fontWeight="800" letterSpacing="5" textAnchor="middle" fill="#ffffff" fontFamily={HEAVY}>
          OSMO · ENGLISH
        </text>
        <text x="200" y="124" fontSize="70" fontWeight="700" textAnchor="middle" fill="#1a1a1a" fontFamily={SERIF}>
          Aa
        </text>
      </svg>
    ),
  };
}

function kanji(): Poster {
  const cells = [];
  for (let i = 0; i < 4; i += 1) {
    cells.push(<rect key={`c${i}`} x={196 + (i % 2) * 86} y={22 + Math.floor(i / 2) * 86} width="86" height="86" fill="none" stroke="#E9E1CF" strokeOpacity="0.35" strokeWidth="1.5" />);
  }
  return {
    textColor: '#F6F0E2',
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill="#22264A" />
        {cells}
        <line x1="239" y1="22" x2="239" y2="194" stroke="#E9E1CF" strokeOpacity="0.2" strokeDasharray="4 5" />
        <line x1="325" y1="22" x2="325" y2="194" stroke="#E9E1CF" strokeOpacity="0.2" strokeDasharray="4 5" />
        <line x1="196" y1="65" x2="368" y2="65" stroke="#E9E1CF" strokeOpacity="0.2" strokeDasharray="4 5" />
        <line x1="196" y1="151" x2="368" y2="151" stroke="#E9E1CF" strokeOpacity="0.2" strokeDasharray="4 5" />
        <text x="203" y="96" fontSize="72" fontWeight="900" fill="#F6F0E2" fontFamily={HEAVY}>山</text>
        <text x="289" y="96" fontSize="72" fontWeight="900" fill="#F6F0E2" fillOpacity="0.28" fontFamily={HEAVY}>山</text>
        <text x="203" y="182" fontSize="72" fontWeight="900" fill="#F6F0E2" fontFamily={HEAVY}>字</text>
        <text x="289" y="182" fontSize="72" fontWeight="900" fill="#F6F0E2" fillOpacity="0.28" fontFamily={HEAVY}>字</text>
        <rect x="34" y="34" width="56" height="56" rx="6" fill="#D23A2A" transform="rotate(-6 62 62)" />
        <text x="62" y="77" fontSize="38" fontWeight="900" textAnchor="middle" fill="#F6F0E2" fontFamily={HEAVY} transform="rotate(-6 62 62)">漢</text>
        <text x="36" y="122" fontSize="11" fontWeight="800" letterSpacing="4" fill="#F6F0E2" fillOpacity="0.7" fontFamily={HEAVY}>N5 — N1</text>
      </svg>
    ),
  };
}

function radicals(): Poster {
  return {
    textColor: '#0B3B34',
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill="#D6F2EA" />
        <circle cx="330" cy="60" r="120" fill="#86E3D2" />
        <text x="34" y="118" fontSize="96" fontWeight="900" fill="#0B3B34" fontFamily={HEAVY}>休</text>
        <text x="150" y="100" fontSize="34" fontWeight="900" fill="#0B3B34" fontFamily={HEAVY}>=</text>
        <rect x="190" y="38" width="74" height="74" rx="10" fill="#F7F3E8" stroke="#0B3B34" strokeWidth="2.5" />
        <text x="227" y="98" fontSize="56" fontWeight="900" textAnchor="middle" fill="#E4572E" fontFamily={HEAVY}>亻</text>
        <text x="282" y="88" fontSize="28" fontWeight="900" fill="#0B3B34" fontFamily={HEAVY}>+</text>
        <rect x="308" y="38" width="74" height="74" rx="10" fill="#F7F3E8" stroke="#0B3B34" strokeWidth="2.5" strokeDasharray="6 5" />
        <text x="345" y="98" fontSize="56" fontWeight="900" textAnchor="middle" fill="#0B3B34" fontFamily={HEAVY}>木</text>
        <text x="227" y="132" fontSize="11" fontWeight="800" textAnchor="middle" fill="#0B3B34" fontFamily={HEAVY}>person</text>
        <text x="345" y="132" fontSize="11" fontWeight="800" textAnchor="middle" fill="#0B3B34" fontFamily={HEAVY}>tree</text>
      </svg>
    ),
  };
}

function german(): Poster {
  return {
    textColor: '#151515',
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill="#F2EEE3" />
        <circle cx="300" cy="96" r="70" fill="#E3B505" />
        <rect x="214" y="132" width="96" height="96" fill="#C62E1F" />
        <rect x="0" y="206" width="400" height="10" fill="#151515" />
        <text x="30" y="132" fontSize="132" fontWeight="900" fill="#151515" fontFamily={HEAVY}>
          ß
        </text>
        <text x="324" y="196" fontSize="12" fontWeight="800" letterSpacing="4" fill="#151515" fontFamily={HEAVY}>
          A1—C1
        </text>
      </svg>
    ),
  };
}

function italian(): Poster {
  return {
    textColor: '#1F2A1C',
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill="#F6E7C8" />
        <circle cx="300" cy="92" r="64" fill="#D9643A" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x="0" y={150 + i * 26} width="400" height="13" fill="#3F8A4F" fillOpacity={0.9 - i * 0.18} />
        ))}
        <text x="34" y="128" fontSize="124" fontWeight="900" fill="#1F2A1C" fontFamily={SERIF}>
          è
        </text>
      </svg>
    ),
  };
}

function portuguese(): Poster {
  const tiles = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = 216 + c * 46;
      const y = 22 + r * 46;
      tiles.push(
        <g key={`${r}-${c}`}>
          <rect x={x} y={y} width="44" height="44" fill="#F4F7FB" stroke="#1F4E9C" strokeWidth="1.5" />
          <circle cx={x + 22} cy={y + 22} r="9" fill="none" stroke="#1F4E9C" strokeWidth="3" />
          <path d={`M${x} ${y + 22} L${x + 22} ${y} L${x + 44} ${y + 22} L${x + 22} ${y + 44} Z`} fill="none" stroke="#1F4E9C" strokeWidth="1.5" />
        </g>,
      );
    }
  }
  return {
    textColor: '#12306A',
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill="#E8EEF8" />
        {tiles}
        <text x="30" y="132" fontSize="128" fontWeight="900" fill="#12306A" fontFamily={HEAVY}>
          ã
        </text>
      </svg>
    ),
  };
}

/** Reading courses share one simple layout: the script's own letters, big, on a flat colour. */
function scriptPoster(glyph: string, small: string, bg: string, block: string, ink: string): () => Poster {
  return () => ({
    textColor: ink,
    art: (
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="250" fill={bg} />
        <rect x="236" y="0" width="164" height="250" fill={block} />
        <text x="318" y="150" fontSize="120" fontWeight="900" textAnchor="middle" fill={bg} fontFamily={HEAVY}>
          {glyph}
        </text>
        <text x="30" y="60" fontSize="30" fontWeight="800" letterSpacing="6" fill={ink} fontFamily={HEAVY} opacity="0.55">
          {small}
        </text>
      </svg>
    ),
  });
}

export const COURSE_POSTERS: Record<CourseId, () => Poster> = {
  kana: scriptPoster('あ', 'アイウエオ', '#FBE3E8', '#B3263F', '#3A0E18'),
  ru: scriptPoster('Я', 'АБВГД', '#E6EEFB', '#1F4EA3', '#0E1F3F'),
  el: scriptPoster('Ω', 'αβγδε', '#E3F4F8', '#0E6E8C', '#062B36'),
  ar: scriptPoster('ع', 'ا ب ت ث', '#E6F4E8', '#1F7A3D', '#0C2E17'),
  hi: scriptPoster('अ', 'कखगघ', '#FBEBD6', '#C2610F', '#3F2006'),
  ko: scriptPoster('한', 'ㄱㄴㄷㄹ', '#ECE4FB', '#5B32B3', '#1F1140'),
  zh: scriptPoster('中', '一二三四', '#FBE2DF', '#B32A1F', '#3F0E0A'),
  de: german,
  it: italian,
  pt: portuguese,
  es: spanish,
  ja: japanese,
  kanji,
  radicals,
  fr: french,
  en: english,
};
