/*
 * Amanat logo concepts. Stage 2 presents three marks; one becomes final after review.
 * Every mark draws in `currentColor` (plus an optional accent) so it works in
 * full colour, monochrome, light and dark without separate files.
 */

// 8-point khatam: two overlapping squares. Outer points at radius R,
// inner corners where the square edges cross, at R * cos45 / cos22.5.
function khatamPoints(cx, cy, R) {
  const r = (R * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8)
  const pts = []
  for (let i = 0; i < 16; i++) {
    const rad = i % 2 === 0 ? R : r
    const a = (i * Math.PI) / 8 - Math.PI / 2
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`)
  }
  return 'M' + pts.join(' L') + ' Z'
}

const STAR = khatamPoints(32, 32, 25)
const KEYHOLE = 'M28.43 31.5 A5 5 0 1 1 35.57 31.5 L36.6 42 L27.4 42 Z'

/** Concept A, "The Seal": a khatam star with a keyhole cut through it. */
export function MarkSeal({ accent = 'currentColor', ...props }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" {...props}>
      <circle cx="32" cy="32" r="30" fill="none" stroke={accent} strokeWidth="2" />
      <path d={STAR + ' ' + KEYHOLE} fill="currentColor" fillRule="evenodd" />
    </svg>
  )
}

/** Concept B, "The Unbroken Thread": one line arrives, closes a loop, and leaves intact. */
export function MarkThread({ accent = 'currentColor', ...props }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" {...props}>
      <path
        d="M5 44 C15 44 22 42 30 34 C38 26 42 18 36 13 C30 8 21 12 24 21 C27 30 35 44 47 44 H52"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="58" cy="44" r="4" fill={accent} />
    </svg>
  )
}

/** Concept C, "The Alif Arch": an alif standing under a protecting arch. */
export function MarkArch({ accent = 'currentColor', ...props }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" {...props}>
      <path
        d="M13 58 V31 C13 19 22 11 32 5 C42 11 51 19 51 31 V58"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path d="M8 58 H56" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      {/* Alif: a slightly slanted stroke, thicker at the head as written with a qalam */}
      <path d="M29.6 21 L35.4 19.4 L33.6 50 L29.2 50 Z" fill={accent} />
    </svg>
  )
}

/**
 * Bilingual wordmark. Urdu is live text in Gulzar (Nastaliq), so it is
 * correctly shaped and joined by the browser, never a distorted drawing.
 */
export function Wordmark({ Mark = MarkSeal, layout = 'inline', size = 'md', accent, className = '' }) {
  const s = {
    sm: { mark: 'size-7', en: 'text-xl', ur: 'text-lg' },
    md: { mark: 'size-9', en: 'text-2xl', ur: 'text-xl' },
    lg: { mark: 'size-16', en: 'text-5xl', ur: 'text-4xl' },
  }[size]

  if (layout === 'stacked') {
    return (
      <span className={`inline-flex flex-col items-center gap-3 ${className}`}>
        <Mark className={s.mark} accent={accent} />
        <span className={`font-display font-medium tracking-tight leading-none ${s.en}`}>Amanat</span>
        <span lang="ur" dir="rtl" className={`font-urdu-display leading-[1.6] ${s.ur}`} style={{ lineHeight: 1.6 }}>
          امانت
        </span>
      </span>
    )
  }

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <Mark className={s.mark} accent={accent} />
      <span className={`font-display font-medium tracking-tight leading-none ${s.en}`}>Amanat</span>
      <span aria-hidden="true" className="h-[1.1em] w-px bg-current opacity-30" />
      <span lang="ur" dir="rtl" className={`font-urdu-display ${s.ur}`} style={{ lineHeight: 1.2 }}>
        امانت
      </span>
    </span>
  )
}
