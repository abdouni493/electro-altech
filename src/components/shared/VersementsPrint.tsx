import { forwardRef } from 'react'
import { format } from 'date-fns'
import type { Client, Sale, StoreSettings } from '@/types'
import type { ClientVersement } from '@/utils/installments'
import { dueState } from '@/utils/installments'
import { formatMoney } from '@/utils/helpers'

interface VersementsPrintProps {
  client: Client
  versements: ClientVersement[]
  /** Facility sales of this client — their schedules are printed as an annex. */
  facilities: Sale[]
  totals: { totalAmount: number; totalPaid: number; totalDebt: number }
  settings: StoreSettings
}

const methodLabel: Record<string, string> = {
  cash: 'Espèces',
  transfer: 'Virement',
  cheque: 'Chèque',
  card: 'Carte',
}

/** Printable statement of every versement made by one client. */
export const VersementsPrint = forwardRef<HTMLDivElement, VersementsPrintProps>(
  ({ client, versements, facilities, totals, settings }, ref) => (
    <div
      ref={ref}
      className="print-area mx-auto max-w-[800px] bg-white p-10 text-ink"
      style={{ fontFamily: 'Inter, sans-serif' }}
    >
      {/* Header */}
      <div className="flex items-start justify-between border-b-2 border-steel-500 pb-5">
        <div className="flex items-center gap-3">
          {settings.logo ? (
            <img src={settings.logo} alt="logo" className="h-16 w-16 rounded-lg object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-steel-500 text-2xl font-bold text-white">
              {settings.name.charAt(0) || 'E'}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-steel-900" style={{ fontFamily: 'Sora, sans-serif' }}>
              {settings.name}
            </h1>
            <p className="text-xs text-steel-600">{settings.description}</p>
            <p className="text-xs text-steel-600">{settings.address}</p>
            <p className="text-xs text-steel-600">
              {settings.phone} · {settings.email}
            </p>
          </div>
        </div>
        <div className="text-right">
          <h2 className="text-xl font-bold uppercase tracking-wide text-steel-500">
            Historique des versements
          </h2>
          <p className="mt-1 text-xs text-steel-600">
            Édité le {format(new Date(), 'dd/MM/yyyy HH:mm')}
          </p>
        </div>
      </div>

      {/* Client */}
      <div className="mt-6 rounded-lg bg-steel-50 p-4">
        <p className="text-xs font-semibold uppercase text-steel-600">Client</p>
        <p className="text-base font-bold text-steel-900">{client.name}</p>
        {client.phone && <p className="text-xs text-steel-600">{client.phone}</p>}
      </div>

      {/* Totals */}
      <div className="mt-4 grid grid-cols-3 gap-3 text-center text-sm">
        <div className="rounded-lg border border-steel-200 p-3">
          <p className="text-xs text-steel-600">Total achats</p>
          <p className="font-bold" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
            {formatMoney(totals.totalAmount, settings.currency)}
          </p>
        </div>
        <div className="rounded-lg border border-steel-200 p-3">
          <p className="text-xs text-steel-600">Total versé</p>
          <p className="font-bold text-eco" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
            {formatMoney(totals.totalPaid, settings.currency)}
          </p>
        </div>
        <div className="rounded-lg border border-steel-200 p-3">
          <p className="text-xs text-steel-600">Reste à payer</p>
          <p className="font-bold text-alert" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
            {formatMoney(totals.totalDebt, settings.currency)}
          </p>
        </div>
      </div>

      {/* Versements */}
      <table className="mt-6 w-full text-sm">
        <thead>
          <tr className="border-b-2 border-steel-500 text-left text-xs uppercase text-steel-600">
            <th className="py-2">Date</th>
            <th className="py-2">Heure</th>
            <th className="py-2">Facture</th>
            <th className="py-2">Mode</th>
            <th className="py-2">Description</th>
            <th className="py-2 text-right">Montant</th>
          </tr>
        </thead>
        <tbody>
          {versements.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-6 text-center text-steel-600">
                Aucun versement enregistré
              </td>
            </tr>
          ) : (
            versements.map((v) => (
              <tr key={v.id} className="border-b border-steel-50">
                <td className="py-2">{format(new Date(v.date), 'dd/MM/yyyy')}</td>
                <td className="py-2">{format(new Date(v.date), 'HH:mm')}</td>
                <td className="py-2" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                  {v.reference}
                </td>
                <td className="py-2">{methodLabel[v.method ?? 'cash'] ?? '—'}</td>
                <td className="py-2">{v.note ?? '—'}</td>
                <td
                  className="py-2 text-right font-semibold"
                  style={{ fontFamily: 'JetBrains Mono, monospace' }}
                >
                  {formatMoney(v.amount, settings.currency)}
                </td>
              </tr>
            ))
          )}
        </tbody>
        {versements.length > 0 && (
          <tfoot>
            <tr className="border-t-2 border-steel-500 font-bold text-steel-900">
              <td className="py-2" colSpan={5}>
                Total versé
              </td>
              <td className="py-2 text-right" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatMoney(
                  versements.reduce((s, v) => s + v.amount, 0),
                  settings.currency,
                )}
              </td>
            </tr>
          </tfoot>
        )}
      </table>

      {/* Facility schedules annex */}
      {facilities.map((sale) => (
        <div key={sale.id} className="mt-8">
          <h3 className="text-sm font-bold uppercase tracking-wide text-steel-500">
            Échéancier — {sale.reference}
          </h3>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="border-b border-steel-200 text-left text-xs uppercase text-steel-600">
                <th className="py-1.5">Mensualité</th>
                <th className="py-1.5">Échéance</th>
                <th className="py-1.5 text-right">Montant</th>
                <th className="py-1.5 text-right">Payé</th>
                <th className="py-1.5 text-right">Reste</th>
                <th className="py-1.5 text-center">Statut</th>
              </tr>
            </thead>
            <tbody>
              {sale.facility?.installments.map((inst) => {
                const state = dueState(inst)
                const label =
                  inst.status === 'paid'
                    ? 'Payée'
                    : state === 'overdue'
                      ? 'En retard'
                      : inst.status === 'partial'
                        ? 'Partielle'
                        : 'En attente'
                return (
                  <tr key={inst.id} className="border-b border-steel-50">
                    <td className="py-1.5">#{inst.number}</td>
                    <td className="py-1.5">{format(new Date(inst.dueDate), 'dd/MM/yyyy')}</td>
                    <td className="py-1.5 text-right" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                      {formatMoney(inst.amount, settings.currency)}
                    </td>
                    <td
                      className="py-1.5 text-right text-eco"
                      style={{ fontFamily: 'JetBrains Mono, monospace' }}
                    >
                      {formatMoney(inst.paidAmount, settings.currency)}
                    </td>
                    <td
                      className="py-1.5 text-right text-alert"
                      style={{ fontFamily: 'JetBrains Mono, monospace' }}
                    >
                      {formatMoney(Math.max(0, inst.amount - inst.paidAmount), settings.currency)}
                    </td>
                    <td className="py-1.5 text-center">{label}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ))}

      {/* Signatures */}
      <div className="mt-12 flex justify-between text-sm">
        <div className="text-center">
          <div className="mb-1 h-12 w-44 border-b border-steel-600" />
          <span className="text-xs text-steel-600">Client</span>
        </div>
        <div className="text-center">
          <div className="mb-1 h-12 w-44 border-b border-steel-600" />
          <span className="text-xs text-steel-600">Le Gérant</span>
        </div>
      </div>

      <div className="mt-10 border-t border-steel-50 pt-4 text-center text-[10px] text-steel-600">
        <p>
          NIF: {settings.nif} · NIS: {settings.nis} · Art: {settings.article} · RC: {settings.rc}
        </p>
        <p className="mt-1">Merci de votre confiance — {settings.name}</p>
      </div>
    </div>
  ),
)
VersementsPrint.displayName = 'VersementsPrint'
