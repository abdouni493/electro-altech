import type { ReactNode } from 'react'
import { clsx } from '@/utils/clsx'

type Tone = 'paid' | 'partial' | 'unpaid' | 'neutral' | 'volt' | 'info' | 'eco'

const tones: Record<Tone, string> = {
  paid: 'bg-eco/15 text-eco border-eco/30',
  partial: 'bg-volt/15 text-[#8A5A06] border-volt/30',
  unpaid: 'bg-alert/15 text-alert border-alert/30',
  neutral: 'bg-steel-300/15 text-steel-600 border-steel-300/30',
  volt: 'bg-volt-shine text-steel-900 border-volt/40',
  info: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
  eco: 'bg-eco/15 text-eco border-eco/30',
}

export const Badge = ({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone
  children: ReactNode
  className?: string
}) => (
  <span
    className={clsx(
      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
      tones[tone],
      className,
    )}
  >
    {children}
  </span>
)

export const statusTone = (status: 'paid' | 'partial' | 'unpaid'): Tone => status
