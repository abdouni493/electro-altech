import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { StoreSettings } from '@/types'
import { INITIAL_SETTINGS } from '@/data/initialData'
import db from '@/utils/api'
import { sync, pull } from '@/utils/sync'

interface SettingsState {
  settings: StoreSettings
  loadFromServer?: () => Promise<void>
  updateSettings: (data: Partial<StoreSettings>) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      settings: INITIAL_SETTINGS,

      loadFromServer: async () => {
        const settings = await pull('paramètres', db.settings.get)
        if (settings) set((s) => ({ settings: { ...s.settings, ...settings } }))
      },

      updateSettings: (data) => {
        set((s) => ({ settings: { ...s.settings, ...data } }))
        sync('paramètres du magasin', () => db.settings.save(get().settings))
      },
    }),
    {
      name: 'electropro-settings',
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SettingsState>
        return { ...current, ...p, settings: { ...INITIAL_SETTINGS, ...(p.settings ?? {}) } }
      },
    },
  ),
)
