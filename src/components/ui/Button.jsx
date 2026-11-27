const VARIANTS = {
  primary: 'bg-amanat text-on-amanat hover:bg-amanat-hover border border-transparent',
  secondary: 'bg-paper-raised text-ink border border-line-strong hover:border-ink-2',
  quiet: 'bg-transparent text-amanat border border-transparent hover:bg-amanat-soft',
  danger: 'bg-transparent text-alert border border-alert hover:bg-alert-soft',
}

const SIZES = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-11 px-5 text-[0.9375rem] gap-2',
  lg: 'h-13 px-7 text-base gap-2.5',
}

/** Polymorphic button: pass `as={Link}` or `as="a"` for navigation. */
export default function Button({ as: Tag = 'button', variant = 'primary', size = 'md', className = '', ...props }) {
  const typeProps = Tag === 'button' && !props.type ? { type: 'button' } : {}
  return (
    <Tag
      className={`inline-flex items-center justify-center rounded-[var(--radius-seal)] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...typeProps}
      {...props}
    />
  )
}
