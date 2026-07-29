import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Client } from '@/types'
import { INITIAL_CLIENTS } from '@/data/initialData'
import db from '@/utils/api'
import { sync, pull } from '@/utils/sync'
import { uid } from '@/utils/helpers'

interface ClientState {
  clients: Client[]
  loadFromServer?: () => Promise<void>
  addClient: (data: Omit<Client, 'id' | 'createdAt'>) => Client
  updateClient: (id: string, data: Partial<Client>) => void
  deleteClient: (id: string) => void
}

export const useClientStore = create<ClientState>()(
  persist(
    (set, get) => ({
      clients: INITIAL_CLIENTS,

      loadFromServer: async () => {
        const clients = await pull('clients', db.clients.list)
        if (clients) set({ clients })
      },

      addClient: (data) => {
        const client: Client = { ...data, id: uid('c'), createdAt: new Date().toISOString() }
        set((s) => ({ clients: [client, ...s.clients] }))
        sync('client créé', () => db.clients.save(client))
        return client
      },

      updateClient: (id, data) => {
        set((s) => ({ clients: s.clients.map((c) => (c.id === id ? { ...c, ...data } : c)) }))
        const client = get().clients.find((c) => c.id === id)
        if (client) sync('client modifié', () => db.clients.save(client))
      },

      deleteClient: (id) => {
        set((s) => ({ clients: s.clients.filter((c) => c.id !== id) }))
        sync('client supprimé', () => db.clients.remove(id))
      },
    }),
    { name: 'electropro-clients' },
  ),
)
