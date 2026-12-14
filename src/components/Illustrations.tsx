import { motion } from 'framer-motion';

/** Open Bible with radiant light and a descending dove — hero artwork. */
export function HeroBible({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 400" className={className} role="img" aria-label="An open Bible glowing with light, with a dove above it">
      <defs>
        <radialGradient id="glow" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#f3e3bb" stopOpacity=".95" />
          <stop offset="45%" stopColor="#cfa03c" stopOpacity=".35" />
          <stop offset="100%" stopColor="#cfa03c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="page" x1="0" x2="1">
          <stop offset="0%" stopColor="#fbf8f1" />
          <stop offset="100%" stopColor="#ece3cf" />
        </linearGradient>
        <linearGradient id="pageR" x1="1" x2="0">
          <stop offset="0%" stopColor="#fbf8f1" />
          <stop offset="100%" stopColor="#ece3cf" />
        </linearGradient>
        <linearGradient id="cover" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1a3575" />
          <stop offset="100%" stopColor="#0b1a3d" />
        </linearGradient>
      </defs>

      <g style={{ transformOrigin: '240px 230px' }} className="animate-rays">
        {Array.from({ length: 18 }).map((_, i) => (
          <rect key={i} x="238" y="20" width="4" height="190" rx="2" fill="#e9cf8f" opacity={i % 2 ? 0.18 : 0.32}
            transform={`rotate(${i * 20} 240 230)`} />
        ))}
      </g>
      <circle cx="240" cy="230" r="190" fill="url(#glow)" />

      {/* Book */}
      <motion.g initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
        <path d="M60 300 Q150 270 238 300 L238 318 Q150 290 60 318 Z" fill="url(#cover)" />
        <path d="M420 300 Q330 270 242 300 L242 318 Q330 290 420 318 Z" fill="url(#cover)" />
        <path d="M70 290 Q150 255 238 285 L238 190 Q150 160 70 195 Z" fill="url(#page)" stroke="#d9c79f" strokeWidth="1.5" />
        <path d="M410 290 Q330 255 242 285 L242 190 Q330 160 410 195 Z" fill="url(#pageR)" stroke="#d9c79f" strokeWidth="1.5" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i} opacity=".45">
            <path d={`M95 ${212 + i * 12} Q160 ${192 + i * 12} 220 ${212 + i * 12}`} stroke="#9a7424" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d={`M260 ${212 + i * 12} Q320 ${192 + i * 12} 385 ${212 + i * 12}`} stroke="#9a7424" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        ))}
        <path d="M240 186 L240 300" stroke="#b8892c" strokeWidth="2" />
        <path d="M236 290 l4 40 l4 -40" fill="#b8892c" />
      </motion.g>

      {/* Dove */}
      <motion.g
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: [0, -8, 0], opacity: 1 }}
        transition={{ opacity: { duration: 1, delay: 0.5 }, y: { duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.5 } }}
      >
        <path d="M240 118 C222 98 196 92 176 98 C196 104 212 116 222 130 Z" fill="#fff" stroke="#e9cf8f" strokeWidth="1.5" />
        <path d="M240 118 C258 98 284 92 304 98 C284 104 268 116 258 130 Z" fill="#fff" stroke="#e9cf8f" strokeWidth="1.5" />
        <ellipse cx="240" cy="130" rx="15" ry="22" fill="#fff" stroke="#e9cf8f" strokeWidth="1.5" />
        <circle cx="240" cy="108" r="8" fill="#fff" stroke="#e9cf8f" strokeWidth="1.5" />
        <path d="M232 152 L240 166 L248 152 Z" fill="#fff" stroke="#e9cf8f" strokeWidth="1.5" />
      </motion.g>

      {[[70, 80], [410, 70], [120, 140], [370, 150], [60, 220], [430, 230]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y - 7} L${x + 2} ${y - 2} L${x + 7} ${y} L${x + 2} ${y + 2} L${x} ${y + 7} L${x - 2} ${y + 2} L${x - 7} ${y} L${x - 2} ${y - 2} Z`}
          fill="#e9cf8f" className="animate-twinkle" style={{ animationDelay: `${i * 0.5}s` }} />
      ))}
    </svg>
  );
}

/** Small artwork used on lesson cards, varied by lesson kind. */
export function LessonArt({ kind, seed = 0, className = '' }: { kind: 'story' | 'missionary' | 'teaching'; seed?: number; className?: string }) {
  const hue = ['#1a3575', '#12275a', '#25468f', '#0b1a3d'][seed % 4];
  return (
    <svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`sky${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={hue} />
          <stop offset="100%" stopColor="#0b1a3d" />
        </linearGradient>
      </defs>
      <rect width="320" height="140" fill={`url(#sky${seed})`} />
      <circle cx={80 + (seed * 37) % 160} cy="46" r="22" fill="#e9cf8f" opacity=".9" />
      <circle cx={80 + (seed * 37) % 160} cy="46" r="40" fill="#e9cf8f" opacity=".12" />
      {kind === 'story' && (
        <>
          <path d="M0 110 Q60 70 120 100 T240 92 T320 100 V140 H0Z" fill="#12275a" />
          <path d="M0 122 Q80 98 160 118 T320 112 V140 H0Z" fill="#060e24" />
          <path d="M250 100 l14 -30 l14 30z" fill="#ddb75e" opacity=".8" />
        </>
      )}
      {kind === 'missionary' && (
        <>
          <path d="M0 112 Q40 104 80 112 T160 112 T240 112 T320 112 V140 H0Z" fill="#12275a" />
          <path d="M140 108 h60 l-8 12 h-44z" fill="#ddb75e" />
          <path d="M168 108 V72 l22 30z" fill="#fbf8f1" />
          <path d="M0 124 Q40 118 80 124 T160 124 T240 124 T320 124 V140 H0Z" fill="#060e24" />
        </>
      )}
      {kind === 'teaching' && (
        <>
          <path d="M0 118 H320 V140 H0Z" fill="#060e24" />
          <path d="M130 116 q30 -12 60 0 v-6 q-30 -12 -60 0z" fill="#ddb75e" />
          <path d="M160 96 q-6 -14 0 -26 q6 12 0 26z" fill="#f3e3bb" />
          <ellipse cx="160" cy="104" rx="18" ry="8" fill="#b8892c" />
        </>
      )}
      {Array.from({ length: 7 }).map((_, i) => (
        <circle key={i} cx={(i * 53 + seed * 19) % 320} cy={(i * 23 + seed * 7) % 60 + 6} r="1.3" fill="#fbf8f1" opacity=".7" />
      ))}
    </svg>
  );
}

export function Cross({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 2v20M5 8h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** Laurel/star seal used on scorecards. */
export function Seal({ passed, className = '' }: { passed: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill={passed ? '#cfa03c' : '#25468f'} />
      <circle cx="60" cy="60" r="46" fill="none" stroke="#fbf8f1" strokeWidth="2" strokeDasharray="3 5" />
      {passed ? (
        <path d="M38 62 l14 14 l30 -32" stroke="#0b1a3d" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M60 32 v56 M38 50 h44" stroke="#fbf8f1" strokeWidth="8" strokeLinecap="round" />
      )}
    </svg>
  );
}
