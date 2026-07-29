import { motion, type HTMLMotionProps } from 'framer-motion'
import { clsx } from '@/utils/clsx'

type Variant = 'primary' | 'volt' | 'ghost' | 'danger' | 'outline' | 'eco'
type Size = 'sm' | 'md' | 'lg' | 'icon'

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'ref'> {
  variant?: Variant
  size?: Size
}

const variants: Record<Variant, string> = {
  primary: 'bg-app-btn text-white shadow-panel hover:shadow-panel-lg',
  volt: 'bg-volt-shine text-steel-900 font-semibold shadow-volt',
  ghost: 'bg-transparent text-steel-600 hover:bg-steel-300/10',
  danger: 'bg-gradient-to-br from-alert to-red-700 text-white shadow-panel',
  outline: 'bg-white/70 text-steel-600 border border-steel-300/40 hover:bg-steel-50',
  eco: 'bg-gradient-to-br from-eco to-green-700 text-white shadow-panel',
}

const sizes: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2.5 text-sm gap-2',
  lg: 'px-6 py-3 text-base gap-2.5',
  icon: 'p-2',
}

export const Button = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  disabled,
  ...props
}: ButtonProps) => (
  <motion.button
    whileHover={disabled ? undefined : { scale: 1.03 }}
    whileTap={disabled ? undefined : { scale: 0.97 }}
    disabled={disabled}
    className={clsx(
      'inline-flex items-center justify-center rounded-xl font-medium transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-volt/50 disabled:cursor-not-allowed disabled:opacity-50',
      variants[variant],
      sizes[size],
      className,
    )}
    {...props}
  >
    {children}
  </motion.button>
)
