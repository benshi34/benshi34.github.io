import './PostArt.css';

// Little looping scenes shown on the right of each card in the blog list.
// Add one per post and register it in SCENES by slug.

const HEART = 'M0 2.2 C-4.4 -0.8 -2.9 -4.4 0 -2.2 C2.9 -4.4 4.4 -0.8 0 2.2 Z';
const SPARKLE =
  'M0 -4 Q0.6 -0.6 4 0 Q0.6 0.6 0 4 Q-0.6 0.6 -4 0 Q-0.6 -0.6 0 -4 Z';
const STAR =
  'M0 -4.5 L1.12 -1.54 L4.28 -1.39 L1.81 0.59 L2.65 3.64 L0 1.9 L-2.65 3.64 L-1.81 0.59 L-4.28 -1.39 L-1.12 -1.54 Z';

function Sparkle({ x, y, fill, className = '' }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path className={`pa-twinkle ${className}`} d={SPARKLE} fill={fill} />
    </g>
  );
}

// Temporal User Models: a past self and a present self chatting across time.
function TemporalUserModelsArt() {
  return (
    <svg viewBox="0 0 150 100" aria-hidden="true">
      <rect width="150" height="100" fill="#edf3fd" />
      <line
        x1="18"
        y1="86"
        x2="132"
        y2="86"
        stroke="#bfd2ee"
        strokeWidth="1.6"
        strokeDasharray="0.5 4"
        strokeLinecap="round"
      />
      <circle cx="40" cy="86" r="2.4" fill="#a9cbfb" />
      <circle cx="108" cy="86" r="2.8" fill="#3b82f6" />
      <text x="40" y="96.5" textAnchor="middle" fontSize="6.5" fill="#8ea6c8">
        2019
      </text>
      <text x="108" y="96.5" textAnchor="middle" fontSize="6.5" fill="#3b82f6">
        now
      </text>

      <path
        className="tum-link"
        d="M53 60 Q73 42 91 55"
        stroke="#a9cbfb"
        strokeWidth="1.6"
        strokeDasharray="0.5 4"
        strokeLinecap="round"
        fill="none"
      />

      <ellipse cx="40" cy="79" rx="9" ry="1.8" fill="#d6e3f6" />
      <g transform="translate(40 66)">
        <g className="tum-past">
          <path
            d="M0 -10.5 q1.5 -5 5.5 -4"
            stroke="#a9cbfb"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
          <ellipse rx="12" ry="11" fill="#a9cbfb" />
          <g className="pa-blink">
            <ellipse cx="-4" cy="-1" rx="1.4" ry="1.9" fill="#1d2b44" />
            <ellipse cx="4" cy="-1" rx="1.4" ry="1.9" fill="#1d2b44" />
          </g>
          <circle cx="-7.5" cy="3.5" r="2" fill="#ff9fb8" opacity="0.75" />
          <circle cx="7.5" cy="3.5" r="2" fill="#ff9fb8" opacity="0.75" />
          <path
            d="M-2 3.5 Q0 5.5 2 3.5"
            stroke="#1d2b44"
            strokeWidth="1"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      </g>

      <ellipse cx="108" cy="79" rx="13" ry="2.2" fill="#d6e3f6" />
      <g transform="translate(108 62)">
        <g className="tum-now">
          <ellipse rx="16" ry="15" fill="#3b82f6" />
          <g className="pa-blink pa-blink-slow">
            <ellipse cx="-5.5" cy="-1.5" rx="1.9" ry="2.5" fill="#0f1d3a" />
            <ellipse cx="5.5" cy="-1.5" rx="1.9" ry="2.5" fill="#0f1d3a" />
          </g>
          <circle cx="-10" cy="4" r="2.6" fill="#ff9fb8" opacity="0.7" />
          <circle cx="10" cy="4" r="2.6" fill="#ff9fb8" opacity="0.7" />
          <path
            d="M-3 4 Q0 7 3 4"
            stroke="#0f1d3a"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      </g>

      <g transform="translate(12 24)">
        <g className="tum-bubble-past">
          <rect width="36" height="16" rx="8" fill="#fff" />
          <path d="M22 15 L30 22 L30 15 Z" fill="#fff" />
          <circle className="pa-dot" cx="11" cy="8" r="1.8" fill="#8fb8f5" />
          <circle className="pa-dot pa-dot-2" cx="18" cy="8" r="1.8" fill="#8fb8f5" />
          <circle className="pa-dot pa-dot-3" cx="25" cy="8" r="1.8" fill="#8fb8f5" />
        </g>
      </g>

      <g transform="translate(94 12)">
        <g className="tum-bubble-now">
          <rect width="40" height="18" rx="9" fill="#fff" />
          <path d="M12 17 L14 25 L19 17 Z" fill="#fff" />
          <g transform="translate(20 9.6) scale(1.3)">
            <path className="pa-beat" d={HEART} fill="#ff6b8a" />
          </g>
        </g>
      </g>
    </svg>
  );
}

// Homecoming: bits of your data flying home, and the house is happy about it.
function HomecomingArt() {
  return (
    <svg viewBox="0 0 150 100" aria-hidden="true">
      <defs>
        <linearGradient id="pa-hc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff7ee" />
          <stop offset="1" stopColor="#ffe3c9" />
        </linearGradient>
        <linearGradient id="pa-hc-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb257" />
          <stop offset="1" stopColor="#ff7a3d" />
        </linearGradient>
      </defs>
      <rect width="150" height="100" fill="url(#pa-hc-sky)" />
      <Sparkle x={22} y={20} fill="#ffc46b" />
      <Sparkle x={130} y={30} fill="#ffb38a" className="pa-twinkle-late" />

      <ellipse cx="75" cy="91" rx="40" ry="4" fill="#f7cfae" />
      <g className="hc-house">
        <rect x="85" y="40" width="7" height="14" rx="1.5" fill="#e65f33" />
        <rect x="56" y="55" width="38" height="35" rx="4" fill="url(#pa-hc-body)" />
        <path
          d="M52 58 L75 38 L98 58 Z"
          fill="#ff6b3d"
          stroke="#ff6b3d"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <rect className="hc-window" x="60" y="64" width="8" height="8" rx="1.5" fill="#ffd66b" />
        <rect className="hc-window" x="82" y="64" width="8" height="8" rx="1.5" fill="#ffd66b" />
        <path d="M70 90 V78 a5 5 0 0 1 10 0 V90 Z" fill="#8a3415" />
        <circle cx="77.6" cy="84.5" r="0.9" fill="#ffd66b" />
      </g>

      <g transform="translate(88.5 37)">
        <path className="hc-heart" d={HEART} fill="#ff7d96" />
        <path className="hc-heart hc-heart-2" d={HEART} fill="#ff9aac" />
      </g>

      <g transform="translate(75 81)">
        <g className="hc-item hc-photo">
          <rect x="-7" y="-5.5" width="14" height="11" rx="1.5" fill="#fff" stroke="#e8c4a4" strokeWidth="0.8" />
          <path d="M-5 3.5 L-1.5 -0.5 L1 2 L2.5 0.5 L5 3.5 Z" fill="#5cbf7a" />
          <circle cx="3" cy="-2.3" r="1.3" fill="#ffc23d" />
        </g>
        <g className="hc-item hc-chat">
          <rect x="-7" y="-5" width="14" height="9" rx="4" fill="#3b82f6" />
          <path d="M-3 3.5 L-5 7 L0 3.5 Z" fill="#3b82f6" />
          <circle cx="-3.2" cy="-0.5" r="0.9" fill="#fff" />
          <circle cx="0" cy="-0.5" r="0.9" fill="#fff" />
          <circle cx="3.2" cy="-0.5" r="0.9" fill="#fff" />
        </g>
        <g className="hc-item hc-note" fill="#e85d9a">
          <ellipse cx="-2.2" cy="4" rx="2.7" ry="2" transform="rotate(-20 -2.2 4)" />
          <rect x="-0.1" y="-6" width="1.4" height="10" rx="0.5" />
          <path d="M1.2 -6 q4 1 4 5 q-1.5 -2.5 -4 -2.5 Z" />
        </g>
        <g className="hc-item hc-pin">
          <path d="M0 6 C-4 1 -5 -1 -5 -2.5 A5 5 0 0 1 5 -2.5 C5 -1 4 1 0 6 Z" fill="#ef4f4f" />
          <circle cx="0" cy="-2.5" r="1.8" fill="#fff" />
        </g>
      </g>
    </svg>
  );
}

// Impersona-Env: a user model chats with an assistant, has a thought, and the
// assistant gets a gold star for it.
function ImpersonaEnvArt() {
  return (
    <svg viewBox="0 0 150 100" aria-hidden="true">
      <defs>
        <filter id="pa-imp-soft" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="0.8" stdDeviation="0.8" floodColor="#7d879c" floodOpacity="0.3" />
        </filter>
      </defs>
      <rect width="150" height="100" fill="#f1f3f9" />

      <g className="imp-b1">
        <rect x="70" y="14" width="40" height="13" rx="6.5" fill="#3b82f6" />
        <rect x="76" y="19.6" width="26" height="1.8" rx="0.9" fill="#fff" opacity="0.9" />
      </g>
      <g className="imp-b2" filter="url(#pa-imp-soft)">
        <rect x="38" y="32" width="46" height="18" rx="7" fill="#fff" />
        <rect x="44" y="37.6" width="32" height="1.8" rx="0.9" fill="#a3abb9" />
        <rect x="44" y="42.6" width="21" height="1.8" rx="0.9" fill="#a3abb9" />
      </g>
      <g className="imp-cloud" filter="url(#pa-imp-soft)">
        <g className="imp-cloud-fill" fill="#fff">
          <circle cx="116" cy="44" r="6" />
          <circle cx="124" cy="39.5" r="7.5" />
          <circle cx="132" cy="44" r="6" />
          <circle cx="124" cy="47" r="6" />
          <circle cx="119" cy="55.5" r="1.9" />
          <circle cx="120.5" cy="60" r="1.2" />
        </g>
        <text x="124" y="47.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="#d08f00">
          !
        </text>
      </g>

      <ellipse cx="28" cy="92" rx="12" ry="2" fill="#dde1ea" />
      <g transform="translate(28 74)">
        <g className="imp-robot">
          <line x1="0" y1="-16" x2="0" y2="-20.5" stroke="#b9c0cc" strokeWidth="1.5" />
          <circle className="imp-bulb" cx="0" cy="-22.5" r="2.4" fill="#c8ced8" />
          <rect x="-9" y="6" width="18" height="10" rx="4" fill="#d5dae3" />
          <rect x="-15.5" y="-8" width="3" height="7" rx="1.5" fill="#cdd3dd" />
          <rect x="12.5" y="-8" width="3" height="7" rx="1.5" fill="#cdd3dd" />
          <rect x="-13" y="-16" width="26" height="22" rx="7" fill="#e6e9f0" stroke="#cdd3dd" strokeWidth="1" />
          <rect x="-9.5" y="-12" width="19" height="13" rx="4.5" fill="#3a4250" />
          <g className="pa-blink pa-blink-slow">
            <circle cx="-4" cy="-6" r="1.9" fill="#7fe3ff" />
            <circle cx="4" cy="-6" r="1.9" fill="#7fe3ff" />
          </g>
          <path d="M-2.5 -2.5 Q0 -0.5 2.5 -2.5" stroke="#7fe3ff" strokeWidth="1" strokeLinecap="round" fill="none" />
        </g>
      </g>
      <text className="imp-plus" x="44" y="58" fontSize="8" fontWeight="800" fill="#e0a100">
        +1
      </text>

      <ellipse cx="122" cy="91" rx="11" ry="2" fill="#dde1ea" />
      <g transform="translate(122 76)">
        <g className="imp-user">
          <ellipse rx="13" ry="12.5" fill="#3b82f6" />
          <ellipse cx="-4.5" cy="-2" rx="3" ry="3.4" fill="#fff" />
          <ellipse cx="4.5" cy="-2" rx="3" ry="3.4" fill="#fff" />
          <g className="imp-pupils">
            <circle cx="-4.6" cy="-1.6" r="1.6" fill="#0f1d3a" />
            <circle cx="4.4" cy="-1.6" r="1.6" fill="#0f1d3a" />
          </g>
          <circle cx="-8.5" cy="4" r="2" fill="#ff9fb8" opacity="0.75" />
          <circle cx="8.5" cy="4" r="2" fill="#ff9fb8" opacity="0.75" />
          <path d="M-2 5 Q0 7 2 5" stroke="#0f1d3a" strokeWidth="1" strokeLinecap="round" fill="none" />
        </g>
      </g>

      <g transform="translate(124 41)">
        <path className="imp-star" d={STAR} fill="#ffc61a" stroke="#f0a800" strokeWidth="0.6" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// PhD applications: a mortarboard tossed off a stack of books while an
// application sails by.
function PhdApplicationArt() {
  return (
    <svg viewBox="0 0 150 100" aria-hidden="true">
      <rect width="150" height="100" fill="#f3effb" />
      <Sparkle x={24} y={28} fill="#b9a8f0" />
      <Sparkle x={126} y={20} fill="#ffc94d" className="pa-twinkle-late" />
      <Sparkle x={122} y={64} fill="#b9a8f0" className="pa-twinkle-mid" />

      <g className="phd-plane">
        <path d="M-6 -3 L7 0 L-6 3.5 L-3.5 0 Z" fill="#fff" stroke="#8b80d6" strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M-3.5 0 L7 0" stroke="#8b80d6" strokeWidth="0.5" />
      </g>

      <ellipse cx="75" cy="92" rx="34" ry="3" fill="#e3dcf4" />
      <g className="phd-books">
        <rect x="49" y="80" width="52" height="10" rx="2" fill="#7c6cf0" />
        <rect x="93" y="81.5" width="6" height="7" rx="1" fill="#fbf8ff" />
        <rect x="54" y="71" width="44" height="9" rx="2" fill="#f4a640" />
        <rect x="55.5" y="72.5" width="5" height="6" rx="1" fill="#fffaf0" />
        <rect x="51" y="63" width="46" height="8" rx="2" fill="#48b3a5" />
        <rect x="89.5" y="64.3" width="5.5" height="5.4" rx="1" fill="#f6fffd" />
      </g>

      <g className="phd-cap">
        <path d="M65 56 V62 Q75 66 85 62 V56 Z" fill="#3a3d58" />
        <path d="M55 54 L75 46 L95 54 L75 62 Z" fill="#2b2d44" />
        <path d="M75 54 L89 56.4" stroke="#f4c542" strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="75" cy="54" r="1.4" fill="#f4c542" />
        <g transform="translate(89 56.4)">
          <g className="phd-tassel">
            <line x1="0" y1="0" x2="0" y2="7" stroke="#f4c542" strokeWidth="1.1" />
            <rect x="-1.4" y="6" width="2.8" height="4.5" rx="1" fill="#f4c542" />
          </g>
        </g>
      </g>
    </svg>
  );
}

const SCENES = {
  'temporal-user-models': TemporalUserModelsArt,
  homecoming: HomecomingArt,
  'impersona-env': ImpersonaEnvArt,
  'phd-application-process': PhdApplicationArt,
};

export default function PostArt({ slug }) {
  const Scene = SCENES[slug];
  if (!Scene) return null;
  return (
    <div className="post-art">
      <Scene />
    </div>
  );
}
