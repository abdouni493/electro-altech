// ============================================================================
// ElectroPro data access layer — Supabase.
//
// Reads go through `v_*` views that return each record already shaped like the
// matching TypeScript interface (camelCase) in a single `doc` jsonb column.
// Writes go through `upsert_* / delete_*` RPC functions which fan the document
// out into the normalised tables inside one transaction (stock movements,
// instalment schedules, versements…).
//
// Everything is defined in `electropro_supabase.sql` at the project root.
//
// The app is local-first: every store keeps working from its persisted local
// state and treats this layer as best-effort sync, so the UI never blocks on
// the network.
// ============================================================================

import { supabase } from './supabase'
import type {
  AppUser,
  CaisseTransaction,
  Client,
  Expense,
  Permissions,
  Product,
  Purchase,
  Sale,
  StoreSettings,
  Supplier,
  Worker,
} from '@/types'

/** Read a view that exposes one `doc` jsonb column per record. */
async function readDocs<T>(view: string): Promise<T[]> {
  const { data, error } = await supabase.from(view).select('doc')
  if (error) throw new Error(`${view}: ${error.message}`)
  return (data ?? []).map((row) => (row as { doc: T }).doc)
}

async function readNames(view: string): Promise<string[]> {
  const { data, error } = await supabase.from(view).select('name').order('name')
  if (error) throw new Error(`${view}: ${error.message}`)
  return (data ?? []).map((row) => (row as { name: string }).name)
}

async function call<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(`${fn}: ${error.message}`)
  return data as T
}

// ----------------------------------------------------------------------------
// Domain entities
// ----------------------------------------------------------------------------

export const db = {
  products: {
    list: () => readDocs<Product>('v_products'),
    save: (product: Product) => call('upsert_product', { p_doc: product }),
    remove: (id: string) => call('delete_product', { p_id: id }),
  },
  clients: {
    list: () => readDocs<Client>('v_clients'),
    save: (client: Client) => call('upsert_client', { p_doc: client }),
    remove: (id: string) => call('delete_client', { p_id: id }),
  },
  suppliers: {
    list: () => readDocs<Supplier>('v_suppliers'),
    save: (supplier: Supplier) => call('upsert_supplier', { p_doc: supplier }),
    remove: (id: string) => call('delete_supplier', { p_id: id }),
  },
  purchases: {
    list: () => readDocs<Purchase>('v_purchases_full'),
    save: (purchase: Purchase) => call('upsert_purchase', { p_doc: purchase }),
    remove: (id: string) => call('delete_purchase', { p_id: id }),
  },
  sales: {
    list: () => readDocs<Sale>('v_sales_full'),
    save: (sale: Sale) => call('upsert_sale', { p_doc: sale }),
    remove: (id: string) => call('delete_sale', { p_id: id }),
  },
  workers: {
    list: () => readDocs<Worker>('v_workers_full'),
    save: (worker: Worker) => call('upsert_worker', { p_doc: worker }),
    remove: (id: string) => call('delete_worker', { p_id: id }),
  },
  expenses: {
    list: () => readDocs<Expense>('v_expenses'),
    save: (expense: Expense) => call('upsert_expense', { p_doc: expense }),
    remove: (id: string) => call('delete_expense', { p_id: id }),
  },
  caisse: {
    list: () => readDocs<CaisseTransaction>('v_caisse_transactions'),
    save: (tx: CaisseTransaction) => call('upsert_caisse_transaction', { p_doc: tx }),
    remove: (id: string) => call('delete_caisse_transaction', { p_id: id }),
  },
  settings: {
    get: async (): Promise<StoreSettings | null> => {
      const rows = await readDocs<StoreSettings>('v_store_settings')
      return rows[0] ?? null
    },
    save: (settings: StoreSettings) => call('save_store_settings', { p_doc: settings }),
  },
  taxonomy: {
    categories: () => readNames('v_categories'),
    brands: () => readNames('v_brands'),
    roles: () => readNames('v_roles'),
    addCategory: (name: string) => call('upsert_category', { p_name: name }),
    addBrand: (name: string) => call('upsert_brand', { p_name: name }),
    addRole: (name: string) => call('upsert_role', { p_name: name }),
  },

  // --------------------------------------------------------------------------
  // Versements — dedicated endpoints so the Clients screen can create, edit and
  // delete a single payment without rewriting the whole invoice.
  // --------------------------------------------------------------------------
  versements: {
    create: (args: {
      saleId: string
      id: string
      amount: number
      paidAt: string
      note?: string
      method?: string
      installmentId?: string
    }) =>
      call('record_versement', {
        p_sale_id: args.saleId,
        p_id: args.id,
        p_amount: args.amount,
        p_paid_at: args.paidAt,
        p_note: args.note ?? null,
        p_method: args.method ?? 'cash',
        p_installment_id: args.installmentId ?? null,
      }),
    update: (args: {
      id: string
      amount: number
      paidAt: string
      note?: string
      method?: string
    }) =>
      call('update_versement', {
        p_id: args.id,
        p_amount: args.amount,
        p_paid_at: args.paidAt,
        p_note: args.note ?? null,
        p_method: args.method ?? 'cash',
      }),
    remove: (id: string) => call('delete_versement', { p_id: id }),
  },

  /** Every unpaid monthly appointment, newest due first — powers the alerts. */
  installmentAlerts: () => readDocs<Record<string, unknown>>('v_installment_alerts'),

  // --------------------------------------------------------------------------
  // Authentication (Supabase Auth + the `app_users` profile table)
  // --------------------------------------------------------------------------
  auth: {
    /** Turn a username OR e-mail into the e-mail Supabase Auth expects. */
    resolveEmail: (identifier: string) =>
      call<string | null>('resolve_login_email', { p_identifier: identifier }),

    signIn: async (email: string, password: string) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error(error.message)
      return data.user
    },

    signOut: async () => {
      await supabase.auth.signOut()
    },

    session: async () => {
      const { data } = await supabase.auth.getSession()
      return data.session
    },

    /** Load the permissions / role profile that belongs to an auth user. */
    profile: async (userId: string): Promise<AppUser | null> => {
      const { data, error } = await supabase
        .from('v_app_users')
        .select('doc')
        .eq('id', userId)
        .maybeSingle()
      if (error) throw new Error(`v_app_users: ${error.message}`)
      return (data as { doc: AppUser } | null)?.doc ?? null
    },

    /**
     * Create a login account inside Supabase Auth **and** its `app_users`
     * profile in one transactional call. Used for the first administrator and
     * for every employee whose "compte de connexion" switch is enabled.
     */
    createAccount: (args: {
      email: string
      password: string
      fullName: string
      username: string
      role: string
      permissions: Permissions | 'ALL'
      isAdmin?: boolean
      workerId?: string | null
    }) =>
      call<string>('create_app_account', {
        p_email: args.email,
        p_password: args.password,
        p_full_name: args.fullName,
        p_username: args.username,
        p_role: args.role,
        p_permissions: args.permissions,
        p_is_admin: args.isAdmin ?? false,
        p_worker_id: args.workerId ?? null,
      }),

    /** True when at least one administrator already exists in the project. */
    adminExists: () => call<boolean>('admin_exists'),
  },
}

export default db
