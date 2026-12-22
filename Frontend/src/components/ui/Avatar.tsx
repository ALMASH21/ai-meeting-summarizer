import { useState } from 'react'
import { avatarColor, initials } from '../../utils/format'
import { cn } from '../../utils/cn'

const SIZES = {
  xs: 'h-6 w-6 text-[9px]',
  sm: 'h-7 w-7 text-[10px]',
  md: 'h-8 w-8 text-[11px]',
  lg: 'h-10 w-10 text-[13px]',
  xl: 'h-16 w-16 text-lg',
} as const

interface AvatarProps {
  name: string
  imageUrl?: string | null
  size?: keyof typeof SIZES
  className?: string
  ring?: boolean
}

export function Avatar({ name, imageUrl, size = 'md', className, ring = false }: AvatarProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null)
  const photoUrl = imageUrl && imageUrl !== failedImageUrl ? imageUrl : null

  return (
    <span
      title={name}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-ink/5 font-semibold uppercase tracking-[0.02em]',
        SIZES[size],
        avatarColor(name),
        ring && 'ring-2 ring-paper-soft',
        className,
      )}
    >
      {photoUrl ? (
        <img
          src={photoUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailedImageUrl(photoUrl)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        initials(name)
      )}
    </span>
  )
}

interface AvatarStackProps {
  names: string[]
  max?: number
  size?: keyof typeof SIZES
  className?: string
}

export function AvatarStack({ names, max = 4, size = 'sm', className }: AvatarStackProps) {
  const visible = names.slice(0, max)
  const overflow = names.length - visible.length
  return (
    <div className={cn('flex items-center', className)}>
      {visible.map((name) => (
        <Avatar key={name} name={name} size={size} ring className="-ml-1.5 first:ml-0" />
      ))}
      {overflow > 0 ? (
        <span
          className={cn(
            'inline-flex items-center justify-center rounded-full border border-line bg-paper font-semibold text-ink-muted ring-2 ring-paper-soft',
            SIZES[size],
            '-ml-1.5',
          )}
        >
          +{overflow}
        </span>
      ) : null}
    </div>
  )
}
