import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { cn } from '../../utils/cn'

const CONTROL =
  'w-full rounded-xl border border-line bg-surface text-[13px] text-ink placeholder:text-ink-faint shadow-[0_1px_0_rgb(255_255_255/0.6)] transition-colors focus:border-accent/60 focus:outline-none focus:ring-4 focus:ring-accent/10 disabled:cursor-not-allowed disabled:bg-paper-soft disabled:text-ink-faint'

export function Label({
  children,
  htmlFor,
  hint,
  className,
}: {
  children: ReactNode
  htmlFor?: string
  hint?: ReactNode
  className?: string
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('flex items-center justify-between gap-3 text-[12px] font-medium text-ink-soft', className)}
    >
      <span>{children}</span>
      {hint ? <span className="font-mono text-[10px] font-normal text-ink-faint">{hint}</span> : null}
    </label>
  )
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
}

export function Input({ className, invalid, ...props }: InputProps) {
  return (
    <input
      className={cn(
        CONTROL,
        'h-10 px-3.5',
        invalid && 'border-danger/50 focus:border-danger focus:ring-danger/10',
        className,
      )}
      {...props}
    />
  )
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(CONTROL, 'min-h-[92px] resize-y px-3.5 py-2.5 leading-6', className)}
      {...props}
    />
  )
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string
}

export function Select({ className, wrapperClassName, children, ...props }: SelectProps) {
  return (
    <div className={cn('relative', wrapperClassName)}>
      <select
        className={cn(
          CONTROL,
          'h-10 cursor-pointer appearance-none pl-3.5 pr-9',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
    </div>
  )
}

interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  'aria-label'?: string
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className,
  'aria-label': ariaLabel,
}: SearchInputProps) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className={cn(CONTROL, 'h-10 rounded-full pl-10 pr-9')}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-ink/5 hover:text-ink"
        >
          <X className="h-3 w-3" />
        </button>
      ) : null}
    </div>
  )
}

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  label?: string
  id?: string
}

export function Switch({ checked, onChange, disabled, label, id }: SwitchProps) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[22px] w-10 shrink-0 items-center rounded-full border transition-colors duration-200 focus-ring disabled:opacity-50',
        checked ? 'border-ink bg-ink' : 'border-line-strong bg-paper-deep',
      )}
    >
      <span
        className={cn(
          'inline-block h-4 w-4 transform rounded-full bg-surface shadow-sm transition-transform duration-200 ease-out',
          checked ? 'translate-x-[20px]' : 'translate-x-[3px]',
        )}
      />
    </button>
  )
}

interface CheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  className?: string
  disabled?: boolean
}

export function Checkbox({ checked, onChange, label, className, disabled }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-[6px] border transition-all duration-150 focus-ring',
        checked
          ? 'border-ink bg-ink text-paper-soft'
          : 'border-line-strong bg-surface text-transparent hover:border-accent/60 hover:bg-accent-wash',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <Check className="h-3 w-3" strokeWidth={2.8} />
    </button>
  )
}
