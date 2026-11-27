import { motion, useReducedMotion } from 'motion/react'

const DONOR_TO_VAULT = 'M80 96 C80 150 240 110 240 158'
const BRANCHES = [
  { d: 'M240 248 C240 292 110 286 110 334', proof: [175, 290], label: 'Ration shop', x: 110 },
  { d: 'M240 248 L240 334', proof: [240, 290], label: 'Hospital', x: 240 },
  { d: 'M240 248 C240 292 370 286 370 334', proof: [305, 290], label: 'School', x: 370 },
]

/**
 * Illustration of Amanat's money flow: donor → smart contract → proof
 * checkpoint → destination. Explanatory only; it is not live data.
 */
export default function ThreadHero() {
  const reduce = useReducedMotion()
  const draw = (delay, duration = 1) =>
    reduce
      ? { initial: false }
      : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { delay, duration, ease: 'easeInOut' } }
  const appear = (delay) =>
    reduce ? { initial: false } : { initial: { opacity: 0, scale: 0.6 }, animate: { opacity: 1, scale: 1 }, transition: { delay, duration: 0.35 } }

  return (
    <figure className="relative">
      <svg viewBox="0 0 480 400" className="w-full" role="img" aria-labelledby="thread-hero-title">
        <title id="thread-hero-title">
          Illustration: your donation travels to a smart contract, which pays a ration shop, hospital or school directly, each only after proof.
        </title>

        {/* Routes, drawn faintly so the whole journey is visible from the start */}
        <g fill="none" stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="4 5">
          <path d={DONOR_TO_VAULT} />
          {BRANCHES.map((b) => <path key={b.label} d={b.d} />)}
        </g>

        {/* The thread */}
        <g fill="none" stroke="var(--thread)" strokeWidth="3" strokeLinecap="round">
          <motion.path d={DONOR_TO_VAULT} {...draw(0.3, 1.1)} />
          {BRANCHES.map((b, i) => <motion.path key={b.label} d={b.d} {...draw(1.5 + i * 0.25, 0.9)} />)}
        </g>

        {/* Donor */}
        <g>
          <circle cx="80" cy="70" r="26" fill="var(--paper-raised)" stroke="var(--ink-2)" strokeWidth="1.5" />
          <text x="80" y="75" textAnchor="middle" className="fill-ink font-sans text-[17px] font-semibold">You</text>
          <text x="118" y="64" className="fill-ink-2 font-sans text-[15px]">give in AVAX</text>
        </g>

        {/* The contract, drawn as the Amanat arch */}
        <g>
          <path d="M204 248 V206 C204 186 220 170 240 158 C260 170 276 186 276 206 V248" fill="var(--seal-soft)" stroke="var(--seal)" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M196 248 H284" stroke="var(--seal)" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="232" y="203" width="16" height="13" rx="2" fill="var(--seal)" />
          <path d="M235 203 v-4 a5 5 0 0 1 10 0 v4" fill="none" stroke="var(--seal)" strokeWidth="2" />
          <text x="296" y="196" className="fill-ink font-sans text-[16px] font-semibold">Smart contract</text>
          <text x="296" y="215" className="fill-ink-2 font-sans text-[14px]">holds it. No person can</text>
          <text x="296" y="233" className="fill-ink-2 font-sans text-[14px]">withdraw it.</text>
        </g>

        {/* Proof checkpoints */}
        {BRANCHES.map((b, i) => (
          <motion.g key={b.label} {...appear(1.3 + i * 0.25)} style={{ transformOrigin: `${b.proof[0]}px ${b.proof[1]}px` }}>
            <rect x={b.proof[0] - 7} y={b.proof[1] - 7} width="14" height="14" transform={`rotate(45 ${b.proof[0]} ${b.proof[1]})`}
              fill="var(--paper)" stroke="var(--evidence)" strokeWidth="1.5" strokeDasharray="3 2" />
          </motion.g>
        ))}

        {/* Destinations */}
        {BRANCHES.map((b) => (
          <g key={b.label}>
            <rect x={b.x - 50} y="336" width="100" height="40" rx="6" fill="var(--paper-raised)" stroke="var(--line-strong)" strokeWidth="1.5" />
            <text x={b.x} y="361" textAnchor="middle" className="fill-ink font-sans text-[15px] font-medium">{b.label}</text>
          </g>
        ))}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-3">
        <span className="inline-flex items-center gap-1.5"><span className="h-[3px] w-5 rounded bg-thread" /> Money moving</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rotate-45 border border-dashed border-evidence" /> Proof required before release
        </span>
        <span>Illustration, not live data</span>
      </figcaption>
    </figure>
  )
}
