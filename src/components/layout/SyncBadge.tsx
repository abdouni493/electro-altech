import { motion } from 'framer-motion'
import { Cloud, CloudOff, CloudUpload, RefreshCw } from 'lucide-react'
import { useSyncStore } from '@/store/useSyncStore'
import { useTranslation } from '@/i18n/useTranslation'
import { flush } from '@/utils/sync'
import { clsx } from '@/utils/clsx'

/**
 * Whether what is on screen has actually reached the database.
 *
 * Writes are queued and retried in the background, which is exactly the kind of
 * thing that must not be invisible: a shop needs to know, before closing the
 * till, that nothing is still sitting in the queue. Tapping it forces a retry.
 */
export const SyncBadge = () => {
  const { t } = useTranslation()
  const pending = useSyncStore((s) => s.pending)
  const syncing = useSyncStore((s) => s.syncing)
  const online = useSyncStore((s) => s.online)

  const state = pending > 0 ? (online ? 'pending' : 'offline') : online ? 'saved' : 'offline'
  const Icon = syncing ? RefreshCw : state === 'saved' ? Cloud : online ? CloudUpload : CloudOff
  const title =
    pending > 0
      ? `${pending} ${t('syncPending')} — ${t('syncRetry')}`
      : online
        ? t('syncSaved')
        : t('syncOffline')

  return (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={() => void flush()}
      title={title}
      aria-label={title}
      className={clsx(
        'relative rounded-xl border p-2 transition',
        state === 'saved' && 'border-steel-300/40 bg-white/70 text-eco hover:bg-steel-50',
        state === 'pending' && 'border-steel-300/40 bg-white/70 text-steel-600 hover:bg-steel-50',
        state === 'offline' && 'border-alert/30 bg-alert/10 text-alert hover:bg-alert/20',
      )}
    >
      <Icon size={18} className={syncing ? 'animate-spin' : undefined} />
      {pending > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-app-btn px-1 text-[10px] font-bold text-white">
          {pending > 99 ? '99+' : pending}
        </span>
      )}
    </motion.button>
  )
}
