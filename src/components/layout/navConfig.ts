import {
  Gauge,
  Refrigerator,
  Truck,
  ScanBarcode,
  ReceiptText,
  Users,
  Factory,
  Wrench,
  Banknote,
  Landmark,
  ChartLine,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'
import type { ModuleKey } from '@/types'
import type { TranslationKey } from '@/i18n/translations'

export interface NavItem {
  key: ModuleKey
  path: string
  labelKey: TranslationKey
  icon: LucideIcon
  color: string
}

// Icons & accent colours tuned for a home-appliance (électroménager) store:
// a control-panel dial, a fridge for stock, delivery trucks, a barcode scanner
// at the till, a factory for manufacturers and a wrench for the fitters.
export const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', path: '/dashboard', labelKey: 'dashboard', icon: Gauge, color: '#38BDF8' },
  { key: 'stock', path: '/stock', labelKey: 'stock', icon: Refrigerator, color: '#22D3EE' },
  { key: 'purchase', path: '/purchase', labelKey: 'purchase', icon: Truck, color: '#FBBF24' },
  { key: 'pos', path: '/pos', labelKey: 'pos', icon: ScanBarcode, color: '#34D399' },
  { key: 'sales', path: '/sales', labelKey: 'sales', icon: ReceiptText, color: '#A3E635' },
  { key: 'clients', path: '/clients', labelKey: 'clients', icon: Users, color: '#818CF8' },
  { key: 'suppliers', path: '/suppliers', labelKey: 'suppliers', icon: Factory, color: '#FB923C' },
  { key: 'workers', path: '/workers', labelKey: 'workers', icon: Wrench, color: '#C084FC' },
  { key: 'expenses', path: '/expenses', labelKey: 'expenses', icon: Banknote, color: '#FB7185' },
  { key: 'caisse', path: '/caisse', labelKey: 'caisse', icon: Landmark, color: '#FACC15' },
  { key: 'reports', path: '/reports', labelKey: 'reports', icon: ChartLine, color: '#2DD4BF' },
  { key: 'settings', path: '/settings', labelKey: 'settings', icon: SlidersHorizontal, color: '#94A3B8' },
]
