import React from 'react';

export const SantaPortraitIcon: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    {/* Badge background */}
    <rect x="2" y="2" width="60" height="60" rx="14" fill="#17388c" stroke="#eef5ff" strokeWidth="3.5" />
    {/* Shoulders / ОХРАНА vest */}
    <path d="M12 58 C14 46, 50 46, 52 58 Z" fill="#1a1f2b" />
    <path d="M22 50 L42 50 L40 58 L24 58 Z" fill="#dc1e1e" />
    {/* Yellow Lego head */}
    <rect x="19" y="21" width="26" height="24" rx="8" fill="#ffd21a" stroke="#0d1e4f" strokeWidth="2.4" />
    {/* Fluffy white beard & moustache */}
    <path
      d="M17 34 C17 46, 25 53, 32 53 C39 53, 47 46, 47 34 C43 38, 37 36, 32 34 C27 36, 21 38, 17 34 Z"
      fill="#ffffff"
      stroke="#0d1e4f"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    {/* Glossy black sunglasses */}
    <rect x="19.5" y="25" width="11" height="8" rx="3" fill="#0d1018" />
    <rect x="33.5" y="25" width="11" height="8" rx="3" fill="#0d1018" />
    <rect x="29.5" y="27" width="5" height="2.6" fill="#0d1018" />
    {/* White lens specular slashes */}
    <path d="M22 31 L26 26.5 M26 31.5 L28.5 28.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M36 31 L40 26.5 M40 31.5 L42.5 28.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
    {/* Red Santa Hat drooping slightly left */}
    <path
      d="M16 22 C17 8, 34 4, 46 16 C48 18, 49 20, 48 22 Z"
      fill="#e32020"
      stroke="#0d1e4f"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M18 14 C11 16, 9 23, 12 26" stroke="#e32020" strokeWidth="6" strokeLinecap="round" fill="none" />
    {/* White hat trim + pom-pom */}
    <rect x="15" y="18" width="34" height="7" rx="3.5" fill="#ffffff" stroke="#0d1e4f" strokeWidth="2.2" />
    <circle cx="11" cy="25" r="5" fill="#ffffff" stroke="#0d1e4f" strokeWidth="2" />
  </svg>
);

export const SantaMiniIcon: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <circle cx="24" cy="26" r="15" fill="#ffd21a" stroke="#0b1b47" strokeWidth="2.8" />
    <path
      d="M11 28 C12 39, 19 44, 24 44 C29 44, 36 39, 37 28 C32 31, 28 30, 24 28 C20 30, 16 31, 11 28 Z"
      fill="#ffffff"
      stroke="#0b1b47"
      strokeWidth="2.4"
    />
    <rect x="13" y="21" width="9.5" height="6.5" rx="2.5" fill="#0d1018" />
    <rect x="25.5" y="21" width="9.5" height="6.5" rx="2.5" fill="#0d1018" />
    <rect x="21.5" y="22.5" width="5" height="2.2" fill="#0d1018" />
    <path d="M15 26 L18.5 22.5 M27.5 26 L31 22.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
    <path
      d="M11 18 C13 6, 30 3, 38 15 L37 18 Z"
      fill="#e32020"
      stroke="#0b1b47"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <rect x="10" y="15" width="28" height="6" rx="3" fill="#ffffff" stroke="#0b1b47" strokeWidth="2.2" />
    <circle cx="9" cy="19" r="4" fill="#ffffff" stroke="#0b1b47" strokeWidth="2" />
  </svg>
);

export const FoxPortraitIcon: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    {/* Pointy ears */}
    <path d="M11 21 L8 6 L21 14 Z" fill="#f26a12" stroke="#0b1b47" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M37 21 L40 6 L27 14 Z" fill="#f26a12" stroke="#0b1b47" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M9.5 11 L8 6 L13.5 9.5 Z" fill="#171922" />
    <path d="M38.5 11 L40 6 L34.5 9.5 Z" fill="#171922" />
    {/* Head */}
    <path
      d="M8 27 C8 16, 15 12, 24 12 C33 12, 40 16, 40 27 C40 35, 32 41, 24 41 C16 41, 8 35, 8 27 Z"
      fill="#f46e14"
      stroke="#0b1b47"
      strokeWidth="2.6"
    />
    {/* White cheek mask */}
    <path
      d="M9 28 C14 25, 20 27, 24 30 C28 27, 34 25, 39 28 C38 35, 31 40, 24 40 C17 40, 10 35, 9 28 Z"
      fill="#fff8ef"
    />
    {/* Eyes & cheeky brows */}
    <circle cx="18" cy="23.5" r="2.7" fill="#12151f" />
    <circle cx="30" cy="23.5" r="2.7" fill="#12151f" />
    <circle cx="17.2" cy="22.6" r="1" fill="#ffffff" />
    <circle cx="29.2" cy="22.6" r="1" fill="#ffffff" />
    <path d="M14 19 L21 20.5 M34 19 L27 20.5" stroke="#181515" strokeWidth="2" strokeLinecap="round" />
    {/* Nose & grin */}
    <ellipse cx="24" cy="29.5" rx="3.4" ry="2.4" fill="#151720" />
    <path d="M20 34 Q24 37.5 28 34" stroke="#151720" strokeWidth="1.8" fill="none" strokeLinecap="round" />
  </svg>
);

export const HeartPipIcon: React.FC<{ filled: boolean; className?: string }> = ({
  filled,
  className = 'w-7 h-7',
}) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M16 28.2 C16 28.2 4 20.6 4 11.6 C4 7.4 7.3 4.2 11.2 4.2 C13.5 4.2 15.1 5.4 16 7.1 C16.9 5.4 18.5 4.2 20.8 4.2 C24.7 4.2 28 7.4 28 11.6 C28 20.6 16 28.2 16 28.2 Z"
      fill={filled ? '#f02630' : '#142654'}
      stroke="#091844"
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    {filled ? (
      <>
        <path
          d="M16 25.4 C16 25.4 6.5 19.2 6.5 11.8 C6.5 8.8 8.8 6.6 11.4 6.6 C13.1 6.6 14.5 7.6 15.3 9"
          fill="none"
          stroke="#ff6b72"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx="10.8" cy="10.2" rx="2.2" ry="1.4" transform="rotate(-32 10.8 10.2)" fill="#ffd0d2" />
      </>
    ) : (
      <path
        d="M12 10 L17 15 L14 19 L19 23"
        stroke="#2c4582"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    )}
  </svg>
);

export const SnowflakeCoinIcon: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <circle cx="18" cy="18" r="15.5" fill="#f7ad12" stroke="#091844" strokeWidth="2.6" />
    <circle cx="18" cy="18" r="12" fill="#ffd43b" stroke="#d98706" strokeWidth="1.6" />
    <g stroke="#fff8c4" strokeWidth="2.1" strokeLinecap="round">
      <line x1="18" y1="9" x2="18" y2="27" />
      <line x1="10.2" y1="13.5" x2="25.8" y2="22.5" />
      <line x1="25.8" y1="13.5" x2="10.2" y2="22.5" />
    </g>
    <circle cx="18" cy="18" r="2.2" fill="#fff8c4" />
  </svg>
);

export const ChampagneBottleIcon: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#0d2a6b" stroke="#ffd859" strokeWidth="2.2" />
    <g transform="rotate(-18 18 18)">
      {/* Cork + gold foil neck */}
      <rect x="16" y="4.5" width="4" height="3.2" rx="1" fill="#e6b873" stroke="#091844" strokeWidth="1.2" />
      <path d="M15.6 7.5 L20.4 7.5 L21.4 13.5 L14.6 13.5 Z" fill="#ffd233" stroke="#091844" strokeWidth="1.3" strokeLinejoin="round" />
      {/* Emerald bottle body */}
      <path
        d="M14.6 13.5 C13.2 15.8, 12.2 17.5, 12.2 20.5 L12.2 29.2 C12.2 30.2, 13 31, 14 31 L22 31 C23 31, 23.8 30.2, 23.8 29.2 L23.8 20.5 C23.8 17.5, 22.8 15.8, 21.4 13.5 Z"
        fill="#158541"
        stroke="#091844"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Festive cream/gold label */}
      <rect x="13.2" y="19.5" width="9.6" height="6.8" rx="1" fill="#fff4cf" stroke="#c98806" strokeWidth="1.1" />
      <line x1="14.6" y1="22.8" x2="21.4" y2="22.8" stroke="#d92027" strokeWidth="1.6" strokeLinecap="round" />
      {/* Glass specular highlight */}
      <line x1="14.5" y1="15.5" x2="14.5" y2="28.5" stroke="#76f0a5" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    </g>
    {/* Tiny celebratory bubbles */}
    <circle cx="25.5" cy="9.5" r="1.4" fill="#ffe77a" />
    <circle cx="27.5" cy="13.2" r="1.0" fill="#fff6c4" />
  </svg>
);

export const SnowflakePickupIcon: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#0b2d69" stroke="#7feaff" strokeWidth="2.2" />
    <g stroke="#e6fbff" strokeWidth="2.2" strokeLinecap="round">
      <line x1="18" y1="6.5" x2="18" y2="29.5" />
      <line x1="8" y1="12.2" x2="28" y2="23.8" />
      <line x1="28" y1="12.2" x2="8" y2="23.8" />
    </g>
    <g stroke="#7ceeff" strokeWidth="1.6" strokeLinecap="round">
      <path d="M15 9.5 L18 12.2 L21 9.5" fill="none" />
      <path d="M15 26.5 L18 23.8 L21 26.5" fill="none" />
      <path d="M9.6 15.6 L13 15 L12.5 11.4" fill="none" />
      <path d="M26.4 20.4 L23 21 L23.5 24.6" fill="none" />
    </g>
    <circle cx="18" cy="18" r="3" fill="#ffffff" stroke="#38d9ff" strokeWidth="1.4" />
  </svg>
);

export const SnowballMiniIcon: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <circle cx="24" cy="25" r="16" fill="#eef6ff" stroke="#0b1b47" strokeWidth="2.8" />
    <path d="M13 21 Q22 14 33 19" stroke="#bcd9ff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <path d="M14 31 Q24 27 34 32" stroke="#bcd9ff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    {/* Tiny red Santa hat & orange Fox tail poking out of the snowball! */}
    <path d="M29 10 L39 7 L34 16 Z" fill="#e32020" stroke="#0b1b47" strokeWidth="1.8" strokeLinejoin="round" />
    <circle cx="40" cy="7" r="2.6" fill="#ffffff" stroke="#0b1b47" strokeWidth="1.4" />
    <path d="M11 30 L5 36 L14 36 Z" fill="#f26a12" stroke="#0b1b47" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

export const CheckeredFlagIcon: React.FC<{ className?: string }> = ({
  className = 'w-7 h-7',
}) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <line x1="7" y1="4" x2="7" y2="29" stroke="#eef5ff" strokeWidth="3" strokeLinecap="round" />
    <path
      d="M8 5 L27 7 L25 19 L8 17 Z"
      fill="#ffffff"
      stroke="#091844"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <rect x="9" y="6" width="5.5" height="5.2" fill="#131929" />
    <rect x="19.5" y="7" width="5.5" height="5.2" fill="#131929" />
    <rect x="14.2" y="11.5" width="5.5" height="5.2" fill="#131929" />
  </svg>
);

export const TitleEmblemSvg: React.FC<{ className?: string }> = ({
  className = 'w-full max-w-[460px]',
}) => (
  <svg viewBox="0 0 540 168" className={className} role="img" aria-label="Погоня за Лисом — Охрана Деда Мороза">
    <defs>
      <linearGradient id="goldTitle" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff7b8" />
        <stop offset="52%" stopColor="#ffd12b" />
        <stop offset="100%" stopColor="#f08f0a" />
      </linearGradient>
      <linearGradient id="iceBar" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#12d6ff" />
        <stop offset="50%" stopColor="#7cf7ff" />
        <stop offset="100%" stopColor="#12d6ff" />
      </linearGradient>
      <filter id="titleDrop" x="-10%" y="-10%" width="120%" height="130%">
        <feDropShadow dx="0" dy="5" stdDeviation="3" floodColor="#061238" floodOpacity="0.85" />
      </filter>
    </defs>

    {/* Tactical ОХРАНА crest ribbon above main display text */}
    <g filter="url(#titleDrop)">
      <rect x="92" y="10" width="356" height="36" rx="11" fill="#111622" stroke="#eef6ff" strokeWidth="3" />
      <text
        x="270"
        y="34"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="17"
        fontWeight="900"
        letterSpacing="2.4"
        fontFamily="Rubik, sans-serif"
      >
        ОХРАНА ДЕДА МОРОЗА
      </text>
    </g>

    {/* Decorative glowing cyan snowflake divider bars */}
    <rect x="20" y="25" width="60" height="5" rx="2.5" fill="url(#iceBar)" />
    <rect x="460" y="25" width="60" height="5" rx="2.5" fill="url(#iceBar)" />

    {/* Primary Bold Toy-Arcade Display Lockup */}
    <g filter="url(#titleDrop)">
      <text
        x="270"
        y="102"
        textAnchor="middle"
        fill="url(#goldTitle)"
        stroke="#081744"
        strokeWidth="12"
        paintOrder="stroke fill"
        fontSize="58"
        fontWeight="900"
        letterSpacing="1.5"
        fontFamily="Rubik, sans-serif"
      >
        ПОГОНЯ
      </text>
      <text
        x="270"
        y="150"
        textAnchor="middle"
        fill="#ffffff"
        stroke="#081744"
        strokeWidth="10"
        paintOrder="stroke fill"
        fontSize="44"
        fontWeight="900"
        letterSpacing="2"
        fontFamily="Rubik, sans-serif"
      >
        ЗА ЛИСОМ
      </text>
    </g>
  </svg>
);
