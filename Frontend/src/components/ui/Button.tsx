import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../utils/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

const BASE =
  'inline-flex select-none items-center justify-center gap-2 rounded-full font-medium tracking-[-0.01em] transition-all duration-200 ease-out focus-ring disabled:pointer-events-none disabled:opacity-[0.45]'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-paper-soft shadow-sm hover:bg-ink-soft active:translate-y-px',
  secondary:
    'border border-line-strong bg-surface text-ink hover:border-ink/25 hover:bg-paper-soft active:translate-y-px',
  ghost: 'text-ink-muted hover:bg-ink/[0.06] hover:text-ink active:translate-y-px',
  danger: 'bg-danger text-white shadow-sm hover:bg-danger/90 active:translate-y-px',
  subtle: 'bg-accent-soft text-accent-deep hover:bg-accent-soft/75 active:translate-y-px',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3.5 text-[12px]',
  md: 'h-10 px-4 text-[13px]',
  lg: 'h-11 px-5 text-sm',
  icon: 'h-9 w-9',
}

export function buttonStyles(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], className)
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({ variant = 'primary', size = 'md', className, ...props }: ButtonProps) {
  return <button className={buttonStyles(variant, size, className)} {...props} />
}

interface LinkButtonProps {
  to: string
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
  children: ReactNode
}

export function LinkButton({
  to,
  variant = 'primary',
  size = 'md',
  className,
  children,
}: LinkButtonProps) {
  return (
    <Link to={to} className={buttonStyles(variant, size, className)}>
      {children}
    </Link>
  )
}
