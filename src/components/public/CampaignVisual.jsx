import { useId } from 'react'
import { ImageOff } from 'lucide-react'
import { DOMAINS } from '../../data/domains.js'

/**
 * Stand-in for campaign photography until organisations upload genuine photos.
 * It is a designed, domain-coloured panel, never a stock photo pretending to
 * show the campaign, and it says so.
 */
export default function CampaignVisual({ domain, className = '', size = 'md', caption = true }) {
  const d = DOMAINS[domain]
  const id = useId()
  const { Icon } = d
  const icon = { sm: 'size-10', md: 'size-14', lg: 'size-20' }[size]

  return (
    <figure className={`relative isolate overflow-hidden ${className}`} style={{ background: d.hue }}>
      <svg className="absolute inset-0 -z-10 size-full text-white opacity-[0.09]" aria-hidden="true">
        <defs>
          <pattern id={id} width="44" height="44" patternUnits="userSpaceOnUse">
            <path d="M22 4 L26 14 L36 10 L32 20 L42 22 L32 24 L36 34 L26 30 L22 40 L18 30 L8 34 L12 24 L2 22 L12 20 L8 10 L18 14 Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
      <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-white/90">
        <Icon className={icon} strokeWidth={1.25} aria-hidden="true" />
        {size !== 'sm' && (
          <span lang="ur" dir="rtl" className="font-urdu-display text-2xl" style={{ lineHeight: 1.6 }}>{d.urdu}</span>
        )}
      </div>
      {caption && (
        <figcaption className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-sm bg-black/35 px-1.5 py-0.5 text-[0.6875rem] text-white/85">
          <ImageOff className="size-3" aria-hidden="true" /> Photo pending from organisation
        </figcaption>
      )}
    </figure>
  )
}
