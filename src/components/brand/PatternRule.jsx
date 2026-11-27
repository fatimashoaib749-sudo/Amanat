import { useId } from 'react'

/**
 * Section divider drawn from Amanat's pattern language: a band of small
 * khatam stars between two hairlines, after the repeat of Sindhi ajrak borders.
 * Decorative only; hidden from assistive technology.
 */
export default function PatternRule({ className = '' }) {
  const id = useId()
  return (
    <svg className={`block h-4 w-full text-thread ${className}`} aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <pattern id={id} width="24" height="16" patternUnits="userSpaceOnUse">
          <path d="M12 2 L14.2 5.8 L18 8 L14.2 10.2 L12 14 L9.8 10.2 L6 8 L9.8 5.8 Z" fill="none" stroke="currentColor" strokeWidth="1" />
          <rect x="10.6" y="6.6" width="2.8" height="2.8" transform="rotate(45 12 8)" fill="currentColor" />
          <circle cx="0" cy="8" r="1" fill="currentColor" />
          <circle cx="24" cy="8" r="1" fill="currentColor" />
        </pattern>
      </defs>
      <line x1="0" y1="0.5" x2="100%" y2="0.5" stroke="currentColor" strokeOpacity="0.5" />
      <rect x="0" y="0" width="100%" height="16" fill={`url(#${id})`} opacity="0.7" />
      <line x1="0" y1="15.5" x2="100%" y2="15.5" stroke="currentColor" strokeOpacity="0.5" />
    </svg>
  )
}
