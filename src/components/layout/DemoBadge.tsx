import { useState } from 'react'
import { motion } from 'framer-motion'
import { FlaskConical, RotateCcw } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useTranslation } from '@/i18n/useTranslation'
import { DEMO_DATA_KEYS } from '@/data/storageKeys'

/**
 * Says out loud that nothing here is real.
 *
 * The app has no database: every screen reads the constant dataset in
 * `data/initialData.ts`, and anything changed during a session only lives in
 * this browser. Tapping the badge puts the dataset back to its starting point,
 * which is what makes a screen re-testable after it has been played with.
 */
export const DemoBadge = () => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const reset = () => {
    try {
      for (const key of DEMO_DATA_KEYS) localStorage.removeItem(key)
    } catch {
      // Private mode / storage disabled: the reload alone restores the demo data.
    }
    window.location.reload()
  }

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen(true)}
        title={t('demoModeHint')}
        aria-label={t('demoModeHint')}
        className="flex items-center gap-1.5 rounded-xl border border-volt/40 bg-volt/10 px-2.5 py-2 text-xs font-semibold text-[#8A5A06] transition hover:bg-volt/20"
      >
        <FlaskConical size={16} />
        <span className="hidden sm:inline">{t('demoMode')}</span>
      </motion.button>

      <Modal open={open} onClose={() => setOpen(false)} size="sm" title={t('demoMode')}>
        <div className="space-y-4">
          <p className="text-sm text-steel-600">{t('demoModeHint')}</p>
          <p className="text-sm text-steel-600">{t('resetDemoMsg')}</p>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button variant="primary" className="flex-1" onClick={reset}>
              <RotateCcw size={16} />
              {t('resetDemo')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
