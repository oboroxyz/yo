'use client'

import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { useId, type InputHTMLAttributes } from 'react'

import { cn } from '@/lib/utils'

interface SearchInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  label?: string
  wrapperClassName?: string
  value: string
  onChange: (value: string) => void
}

export default function SearchInput({
  label = 'Search',
  value,
  onChange,
  wrapperClassName,
  className,
  id,
  type,
  ...props
}: SearchInputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className={cn('w-full', wrapperClassName)}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <MagnifyingGlassIcon
          size={18}
          weight="bold"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-moderate -mt-1.5"
        />
        <input
          id={inputId}
          type={type ?? 'search'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            'w-full rounded-full border border-black/10 bg-white/90 pl-9 pr-3 py-2 text-sm outline-none transition',
            className
          )}
          {...props}
        />
      </div>
    </div>
  )
}
