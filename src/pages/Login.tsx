import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import {
  WashingMachine,
  Globe,
  UserPlus,
  LogIn,
  ChevronDown,
  Zap,
  Refrigerator,
  AirVent,
  Microwave,
  Loader2,
  WifiOff,
} from 'lucide-react'
import { useAuthStore } from '@/store/useAuthStore'
import { useTranslation } from '@/i18n/useTranslation'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

const loginSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
})
type LoginForm = z.infer<typeof loginSchema>

/** Decorative appliance line-up floating behind the login card. */
const APPLIANCES = [
  { Icon: Refrigerator, className: 'left-[8%] top-[18%]', delay: 0 },
  { Icon: WashingMachine, className: 'left-[16%] bottom-[14%]', delay: 1.2 },
  { Icon: AirVent, className: 'right-[10%] top-[22%]', delay: 0.6 },
  { Icon: Microwave, className: 'right-[16%] bottom-[18%]', delay: 1.8 },
]

export const Login = () => {
  const { t, toggleLang, lang } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  /** Page the guard bounced us from — signing in returns there, not to the dashboard. */
  const from = (location.state as { from?: string } | null)?.from
  const login = useAuthStore((s) => s.login)
  const createAdmin = useAuthStore((s) => s.createAdmin)
  const checkAdminExists = useAuthStore((s) => s.checkAdminExists)
  const remoteAdminExists = useAuthStore((s) => s.remoteAdminExists)
  const [showCreate, setShowCreate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(true)

  // Ask Supabase whether an administrator already exists, so the create button
  // also disappears when the account was created elsewhere (SQL seed, another
  // workstation, a fresh browser profile…).
  useEffect(() => {
    let cancelled = false
    void checkAdminExists().finally(() => {
      if (!cancelled) setChecking(false)
    })
    return () => {
      cancelled = true
    }
  }, [checkAdminExists])

  /**
   * Show the "Créer un compte Admin" button until Supabase confirms an
   * administrator exists. Only a confirmed `true` hides it: while the answer is
   * unknown the offer stays up, and the attempt then fails with a clear
   * "Supabase injoignable" message rather than silently doing nothing.
   */
  const canCreateAdmin = !checking && remoteAdminExists !== true

  // Collapse the form as soon as it must no longer be offered.
  useEffect(() => {
    if (!canCreateAdmin && showCreate) setShowCreate(false)
  }, [canCreateAdmin, showCreate])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })

  const onLogin = async (data: LoginForm) => {
    setBusy(true)
    const result = await login(data.identifier, data.password)
    setBusy(false)
    if (result.ok) {
      toast.success(`${t('welcomeBack')}, ${result.user.fullName}`)
      if (result.source === 'local') toast(t('offlineMode'), { icon: '📴' })
      navigate(from ?? '/dashboard', { replace: true })
    } else {
      toast.error(result.reason === 'offline' ? t('loginOffline') : t('wrongCredentials'))
    }
  }

  // create-account form (first administrator)
  const createSchema = z
    .object({
      fullName: z.string().min(2),
      username: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(6),
      confirm: z.string().min(6),
    })
    .refine((d) => d.password === d.confirm, { path: ['confirm'], message: t('passwordMismatch') })
  type CreateForm = z.infer<typeof createSchema>

  const createForm = useForm<CreateForm>({ resolver: zodResolver(createSchema) })

  const onCreate = async (data: CreateForm) => {
    setBusy(true)
    const result = await createAdmin({
      fullName: data.fullName,
      username: data.username,
      email: data.email,
      password: data.password,
    })
    setBusy(false)

    if (!result.ok) {
      // The account was NOT created — keep the button and the form visible.
      toast.error(
        result.reason === 'offline'
          ? t('createAdminOffline')
          : result.reason === 'exists'
            ? t('adminAlreadyExists')
            : result.reason === 'taken'
              ? t('adminIdentifierTaken')
              : result.reason === 'refused'
                ? t('createAdminRefused')
                : t('createAdminFailed'),
      )
      return
    }

    // Created correctly in Supabase: `remoteAdminExists` is now true, which
    // hides the button for good — on this browser and on every other one.
    setShowCreate(false)
    createForm.reset()
    toast.success(t('accountCreated'))
    navigate(from ?? '/dashboard', { replace: true })
  }

  return (
    <div className="tech-sheen relative flex min-h-screen items-center justify-center overflow-hidden bg-app-sidebar p-4">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-volt/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-steel-300/25 blur-3xl" />

      {/* Floating appliance silhouettes */}
      {APPLIANCES.map(({ Icon, className, delay }, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.13, y: [0, -14, 0] }}
          transition={{ opacity: { duration: 1 }, y: { duration: 7, repeat: Infinity, delay } }}
          className={`pointer-events-none absolute hidden text-white lg:block ${className}`}
        >
          <Icon size={104} strokeWidth={1} />
        </motion.div>
      ))}

      {/* Language toggle */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={toggleLang}
        className="glass absolute end-5 top-5 flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
      >
        <Globe size={16} />
        {lang === 'fr' ? 'العربية' : 'Français'}
      </motion.button>

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md"
      >
        {/* Brand mark — appliance drum with a voltage bolt */}
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.2, type: 'spring', damping: 12 }}
          className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-neon-shine bg-[length:200%_200%] shadow-neon animate-gradient-shift"
        >
          <WashingMachine size={40} className="text-white" />
          <span className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-xl bg-volt-shine shadow-volt">
            <Zap size={16} className="text-steel-900" />
          </span>
        </motion.div>
        <div className="mb-6 text-center">
          <h1 className="text-display text-4xl font-extrabold text-white">{t('appName')}</h1>
          <p className="mt-1 text-sm text-steel-200/85">{t('appTagline')}</p>
        </div>

        {/* Card */}
        <div className="glass rounded-3xl p-7 shadow-panel-lg">
          <p className="mb-5 text-center text-sm text-white/80">{t('loginSubtitle')}</p>

          <form onSubmit={handleSubmit(onLogin)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-white/90">
                {t('email')} / {t('username')}
              </label>
              {/* Mobile keyboards capitalise the first letter and offer to
                  "correct" an address — both turn a valid e-mail into a failed
                  sign-in, so they are switched off here. */}
              <input
                {...register('identifier')}
                placeholder="admin@electropro.dz"
                autoComplete="username"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white outline-none transition placeholder:text-white/40 focus:border-volt focus:ring-2 focus:ring-volt/30"
              />
              {errors.identifier && <p className="mt-1 text-xs text-volt-light">{t('required')}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-white/90">{t('password')}</label>
              <input
                type="password"
                {...register('password')}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white outline-none transition placeholder:text-white/40 focus:border-volt focus:ring-2 focus:ring-volt/30"
              />
              {errors.password && <p className="mt-1 text-xs text-volt-light">{t('required')}</p>}
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
              {busy ? <Loader2 size={18} className="animate-spin" /> : <LogIn size={18} />}
              {busy ? t('connecting') : t('login')}
            </Button>
          </form>

          {/* Create the very first administrator — hidden once one exists */}
          {checking && (
            <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-white/45">
              <Loader2 size={13} className="animate-spin" />
              {t('checkingAccounts')}
            </p>
          )}

          {canCreateAdmin && (
            <>
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-volt/40 bg-volt/10 px-4 py-2.5 text-sm font-semibold text-volt-light transition hover:bg-volt/20"
              >
                <UserPlus size={16} />
                {t('createAdmin')}
                <ChevronDown size={16} className={`transition ${showCreate ? 'rotate-180' : ''}`} />
              </button>
              {!showCreate && (
                <p className="mt-2 text-center text-[11px] leading-snug text-white/50">
                  {t('createAdminHint')}
                </p>
              )}
            </>
          )}

          <AnimatePresence>
            {showCreate && canCreateAdmin && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={createForm.handleSubmit(onCreate)}
                className="mt-4 space-y-3 overflow-hidden border-t border-white/15 pt-4"
              >
                <Input label={<span className="text-white/90">{t('fullName')}</span>} {...createForm.register('fullName')} error={createForm.formState.errors.fullName && t('required')} className="bg-white/90" />
                <Input label={<span className="text-white/90">{t('username')}</span>} {...createForm.register('username')} error={createForm.formState.errors.username && t('required')} className="bg-white/90" />
                <Input label={<span className="text-white/90">{t('email')}</span>} type="email" {...createForm.register('email')} error={createForm.formState.errors.email && t('required')} className="bg-white/90" />
                <div className="grid grid-cols-2 gap-3">
                  <Input label={<span className="text-white/90">{t('password')}</span>} type="password" {...createForm.register('password')} error={createForm.formState.errors.password && t('required')} className="bg-white/90" />
                  <Input label={<span className="text-white/90">{t('confirmPassword')}</span>} type="password" {...createForm.register('confirm')} error={createForm.formState.errors.confirm?.message} className="bg-white/90" />
                </div>
                <Button type="submit" variant="eco" size="lg" className="w-full" disabled={busy}>
                  {busy ? <Loader2 size={18} className="animate-spin" /> : <UserPlus size={18} />}
                  {t('createMyAdmin')}
                </Button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-white/45">
          <WifiOff size={12} />
          {t('offlineMode')}
        </p>
      </motion.div>
    </div>
  )
}
