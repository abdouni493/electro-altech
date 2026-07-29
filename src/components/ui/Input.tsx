import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes, type ReactNode } from 'react'
import { clsx } from '@/utils/clsx'

interface FieldProps {
  label?: ReactNode
  error?: string
  hint?: string
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldProps>(
  ({ label, error, hint, className, id, ...props }, ref) => (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="label-app">
          {label}
        </label>
      )}
      <input ref={ref} id={id} className={clsx('input-app', error && 'border-alert', className)} {...props} />
      {error ? (
        <p className="mt-1 text-xs text-alert">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-steel-600/60">{hint}</p>
      ) : null}
    </div>
  ),
)
Input.displayName = 'Input'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps>(
  ({ label, error, className, id, ...props }, ref) => (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="label-app">
          {label}
        </label>
      )}
      <textarea ref={ref} id={id} rows={3} className={clsx('input-app resize-none', error && 'border-alert', className)} {...props} />
      {error && <p className="mt-1 text-xs text-alert">{error}</p>}
    </div>
  ),
)
Textarea.displayName = 'Textarea'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, FieldProps {
  children: ReactNode
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, className, id, children, ...props }, ref) => (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="label-app">
          {label}
        </label>
      )}
      <select ref={ref} id={id} className={clsx('input-app cursor-pointer', error && 'border-alert', className)} {...props}>
        {children}
      </select>
      {error && <p className="mt-1 text-xs text-alert">{error}</p>}
    </div>
  ),
)
Select.displayName = 'Select'
