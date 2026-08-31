import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { StoreSettings } from '@/types'
import { INITIAL_SETTINGS } from '@/data/initialData'

interface SettingsState {
  settings: StoreSettings
  updateSettings: (data: Partial<StoreSettings>) => void
  /** Put the demo letterhead back — handy after experimenting on the form. */
  resetSettings: () => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: INITIAL_SETTINGS,

      updateSettings: (data) => set((s) => ({ settings: { ...s.settings, ...data } })),

      resetSettings: () => set({ settings: INITIAL_SETTINGS }),
    }),
    {
      name: 'electropro-demo-settings',
      // A field added to StoreSettings after a session was saved must still get
      // its demo default rather than coming back undefined.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SettingsState>
        return { ...current, ...p, settings: { ...INITIAL_SETTINGS, ...(p.settings ?? {}) } }
      },
    },
  ),
)
