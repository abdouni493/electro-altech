// ============================================================================
// ElectroPro — constant demo dataset.
//
// The application runs entirely in the browser: there is NO database, no API
// and no network call anywhere. Every screen is fed from the constants below,
// which are loaded into the zustand stores as their initial state and then
// kept in localStorage so a demo session survives a reload.
//
// Dates are computed relative to the day the app is opened, so the dashboard,
// the reports and the alerts always have something meaningful to show: recent
// sales, an overdue instalment, a product about to expire, a low stock line.
// ============================================================================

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
import { fullPermissions } from '@/utils/helpers'
import { syncSale } from '@/utils/installments'

// ----------------------------------------------------------------------------
// Date helpers — everything is anchored on "today" so the demo never goes stale
// ----------------------------------------------------------------------------

const TODAY = new Date()

/** `offset` days from today, at the given hour, as a full ISO datetime. */
const at = (offset: number, hour = 10, minute = 0): string => {
  const d = new Date(TODAY)
  d.setDate(d.getDate() + offset)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

const ymd = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** `offset` days from today as `YYYY-MM-DD`. */
const day = (offset: number): string => {
  const d = new Date(TODAY)
  d.setDate(d.getDate() + offset)
  return ymd(d)
}

/** `offset` months from today as `YYYY-MM-DD`, keeping the day of the month. */
const month = (offset: number): string => {
  const d = new Date(TODAY)
  d.setDate(1)
  d.setMonth(d.getMonth() + offset)
  d.setDate(Math.min(TODAY.getDate(), 28))
  return ymd(d)
}

/** `YYYY-MM` of the month `offset` months away — the payroll period format. */
const period = (offset: number): string => {
  const d = new Date(TODAY)
  d.setDate(1)
  d.setMonth(d.getMonth() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const YEAR = TODAY.getFullYear()

// ----------------------------------------------------------------------------
// Taxonomies
// ----------------------------------------------------------------------------

export const INITIAL_CATEGORIES: string[] = [
  'Réfrigération',
  'Lavage',
  'Cuisson',
  'Climatisation',
  'Audio & TV',
  'Petit électroménager',
]

export const INITIAL_BRANDS: string[] = [
  'Condor',
  'Brandt',
  'LG',
  'Samsung',
  'Beko',
  'Iris',
  'Geant',
]

export const INITIAL_ROLES: string[] = [
  'Administrateur',
  'Vendeur',
  'Caissier',
  'Magasinier',
  'Technicien',
]

// ----------------------------------------------------------------------------
// Products — includes low-stock lines and expiring items so the alert panel,
// the stock badges and the dashboard warnings all have something to display.
// ----------------------------------------------------------------------------

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'p-refrig-condor',
    name: 'Réfrigérateur Condor 420L No Frost',
    description: 'Combiné 2 portes, classe A+, distributeur d’eau, inox brossé.',
    barcode: '6130010000017',
    brand: 'Condor',
    category: 'Réfrigération',
    purchasePrice: 78000,
    salePrice: 96500,
    quantity: 14,
    minQuantity: 4,
    createdAt: at(-210, 9),
  },
  {
    id: 'p-refrig-lg',
    name: 'Réfrigérateur LG InstaView 508L',
    description: 'Side-by-side, Door-in-Door, compresseur linéaire garanti 10 ans.',
    barcode: '6130010000024',
    brand: 'LG',
    category: 'Réfrigération',
    purchasePrice: 152000,
    salePrice: 189000,
    // Under the threshold — shows up in the low-stock alerts.
    quantity: 3,
    minQuantity: 5,
    createdAt: at(-190, 9),
  },
  {
    id: 'p-congel-beko',
    name: 'Congélateur Beko 6 tiroirs',
    description: 'Armoire verticale 220L, alarme porte ouverte, No Frost.',
    barcode: '6130010000031',
    brand: 'Beko',
    category: 'Réfrigération',
    purchasePrice: 66000,
    salePrice: 82000,
    quantity: 9,
    minQuantity: 3,
    createdAt: at(-175, 11),
  },
  {
    id: 'p-lave-brandt',
    name: 'Lave-linge Brandt 8 kg',
    description: 'Frontal 1200 tr/min, 15 programmes, départ différé.',
    barcode: '6130010000048',
    brand: 'Brandt',
    category: 'Lavage',
    purchasePrice: 54000,
    salePrice: 69900,
    quantity: 21,
    minQuantity: 6,
    createdAt: at(-160, 10),
  },
  {
    id: 'p-lave-samsung',
    name: 'Lave-linge Samsung EcoBubble 9 kg',
    description: 'Moteur Digital Inverter, lavage à froid EcoBubble, AddWash.',
    barcode: '6130010000055',
    brand: 'Samsung',
    category: 'Lavage',
    purchasePrice: 88000,
    salePrice: 109000,
    quantity: 6,
    minQuantity: 4,
    createdAt: at(-150, 10),
  },
  {
    id: 'p-vaisselle-condor',
    name: 'Lave-vaisselle Condor 12 couverts',
    description: '6 programmes, demi-charge, sécurité anti-fuite.',
    barcode: '6130010000062',
    brand: 'Condor',
    category: 'Lavage',
    purchasePrice: 61000,
    salePrice: 76500,
    // Exactly at the threshold — also counted as an alert.
    quantity: 5,
    minQuantity: 5,
    createdAt: at(-140, 14),
  },
  {
    id: 'p-cuisiniere-iris',
    name: 'Cuisinière Iris 5 feux inox',
    description: 'Four à gaz 60L avec tournebroche, allumage électrique.',
    barcode: '6130010000079',
    brand: 'Iris',
    category: 'Cuisson',
    purchasePrice: 43000,
    salePrice: 55000,
    quantity: 17,
    minQuantity: 5,
    createdAt: at(-130, 9),
  },
  {
    id: 'p-four-brandt',
    name: 'Four encastrable Brandt 70L',
    description: 'Chaleur tournante, nettoyage catalyse, minuteur électronique.',
    barcode: '6130010000086',
    brand: 'Brandt',
    category: 'Cuisson',
    purchasePrice: 39000,
    salePrice: 49500,
    quantity: 12,
    minQuantity: 4,
    createdAt: at(-120, 15),
  },
  {
    id: 'p-clim-samsung',
    name: 'Climatiseur Samsung 12000 BTU',
    description: 'Split inverter Wind-Free, filtre tri-care, gaz R32.',
    barcode: '6130010000093',
    brand: 'Samsung',
    category: 'Climatisation',
    purchasePrice: 74000,
    salePrice: 94000,
    quantity: 8,
    minQuantity: 4,
    createdAt: at(-110, 11),
  },
  {
    id: 'p-clim-condor',
    name: 'Climatiseur Condor 9000 BTU',
    description: 'Split mural, mode nuit, installation incluse.',
    barcode: '6130010000109',
    brand: 'Condor',
    category: 'Climatisation',
    purchasePrice: 58000,
    salePrice: 72000,
    // Well under the threshold — the most urgent stock alert.
    quantity: 2,
    minQuantity: 6,
    createdAt: at(-100, 11),
  },
  {
    id: 'p-tv-samsung',
    name: 'TV LED Samsung 55" 4K Crystal',
    description: 'Smart TV Tizen, HDR10+, 3 HDMI, pied central.',
    barcode: '6130010000116',
    brand: 'Samsung',
    category: 'Audio & TV',
    purchasePrice: 96000,
    salePrice: 124000,
    quantity: 10,
    minQuantity: 3,
    createdAt: at(-90, 16),
  },
  {
    id: 'p-micro-lg',
    name: 'Micro-ondes LG 25L grill',
    description: 'Revêtement EasyClean, 1000 W, plateau 27 cm.',
    barcode: '6130010000123',
    brand: 'LG',
    category: 'Petit électroménager',
    purchasePrice: 21000,
    salePrice: 27500,
    quantity: 15,
    minQuantity: 5,
    createdAt: at(-80, 10),
  },
  {
    id: 'p-filtre-eau',
    name: 'Cartouche filtre à eau (6 mois)',
    description: 'Compatible réfrigérateurs américains, charbon actif.',
    barcode: '6130010000130',
    brand: 'Geant',
    category: 'Petit électroménager',
    purchasePrice: 1200,
    salePrice: 2400,
    quantity: 48,
    minQuantity: 12,
    hasExpiration: true,
    // Expires soon — drives the "péremption proche" alert.
    expirationDate: day(18),
    createdAt: at(-70, 9),
  },
  {
    id: 'p-piles-lr20',
    name: 'Pack piles alcalines LR20 (x4)',
    description: 'Piles longue durée pour télécommandes et petits appareils.',
    barcode: '6130010000147',
    brand: 'Geant',
    category: 'Petit électroménager',
    purchasePrice: 300,
    salePrice: 750,
    quantity: 120,
    minQuantity: 30,
    hasExpiration: true,
    // Already past its date — drives the "périmé" alert.
    expirationDate: day(-9),
    createdAt: at(-60, 9),
  },
]

// ----------------------------------------------------------------------------
// Suppliers
// ----------------------------------------------------------------------------

export const INITIAL_SUPPLIERS: Supplier[] = [
  {
    id: 'sp-electrodz',
    name: 'SARL Électro Distribution',
    phone: '0555 12 34 56',
    address: 'Zone industrielle, Rouiba, Alger',
    createdAt: at(-220, 9),
  },
  {
    id: 'sp-condor',
    name: 'Condor Électroménager — Agence Est',
    phone: '0770 88 21 09',
    address: 'Route de Sétif, Bordj Bou Arréridj',
    createdAt: at(-215, 9),
  },
  {
    id: 'sp-medina',
    name: 'Établissement Medina Import',
    phone: '0661 45 78 22',
    address: 'Rue Larbi Ben M’hidi, Oran',
    createdAt: at(-200, 9),
  },
  {
    id: 'sp-global',
    name: 'Global Home Appliances',
    phone: '0540 33 09 87',
    address: 'Cité 500 Logements, Constantine',
    createdAt: at(-120, 9),
  },
]

// ----------------------------------------------------------------------------
// Clients
// ----------------------------------------------------------------------------

export const INITIAL_CLIENTS: Client[] = [
  { id: 'c-benali', name: 'Karim Benali', phone: '0661 23 45 67', createdAt: at(-180, 9) },
  { id: 'c-hadjar', name: 'Nadia Hadjar', phone: '0770 98 76 54', createdAt: at(-150, 9) },
  { id: 'c-mansouri', name: 'Sofiane Mansouri', phone: '0555 44 33 22', createdAt: at(-120, 9) },
  { id: 'c-cafe', name: 'Café El Djazaïr', phone: '0540 11 22 33', createdAt: at(-95, 9) },
  { id: 'c-touati', name: 'Yasmine Touati', phone: '0699 77 88 99', createdAt: at(-60, 9) },
  { id: 'c-oliviers', name: 'Résidence Les Oliviers', phone: '0771 65 43 21', createdAt: at(-30, 9) },
]

// ----------------------------------------------------------------------------
// Purchases — a settled invoice, two partials and one completely unpaid, so the
// supplier debt columns and the payment modal all have data to work with.
// ----------------------------------------------------------------------------

export const INITIAL_PURCHASES: Purchase[] = [
  {
    id: 'pu-2001',
    reference: `ACH-${YEAR}-001`,
    supplierId: 'sp-condor',
    supplierName: 'Condor Électroménager — Agence Est',
    lines: [
      {
        productId: 'p-refrig-condor',
        productName: 'Réfrigérateur Condor 420L No Frost',
        barcode: '6130010000017',
        quantity: 10,
        purchasePrice: 78000,
        salePrice: 96500,
        minQuantity: 4,
      },
      {
        productId: 'p-clim-condor',
        productName: 'Climatiseur Condor 9000 BTU',
        barcode: '6130010000109',
        quantity: 8,
        purchasePrice: 58000,
        salePrice: 72000,
        minQuantity: 6,
      },
    ],
    total: 1244000,
    paid: 1244000,
    payments: [
      { id: 'pay-2001-a', amount: 800000, date: at(-58, 11), method: 'transfer', note: 'Virement BNA' },
      { id: 'pay-2001-b', amount: 444000, date: at(-40, 14), method: 'cheque', note: 'Chèque n°114520' },
    ],
    date: at(-58, 11),
    createdAt: at(-58, 11),
  },
  {
    id: 'pu-2002',
    reference: `ACH-${YEAR}-002`,
    supplierId: 'sp-electrodz',
    supplierName: 'SARL Électro Distribution',
    lines: [
      {
        productId: 'p-lave-samsung',
        productName: 'Lave-linge Samsung EcoBubble 9 kg',
        barcode: '6130010000055',
        quantity: 12,
        purchasePrice: 88000,
        salePrice: 109000,
        minQuantity: 4,
      },
      {
        productId: 'p-tv-samsung',
        productName: 'TV LED Samsung 55" 4K Crystal',
        barcode: '6130010000116',
        quantity: 6,
        purchasePrice: 96000,
        salePrice: 124000,
        minQuantity: 3,
      },
    ],
    total: 1632000,
    paid: 900000,
    payments: [
      { id: 'pay-2002-a', amount: 900000, date: at(-34, 10), method: 'transfer', note: 'Acompte 55 %' },
    ],
    date: at(-34, 10),
    createdAt: at(-34, 10),
  },
  {
    id: 'pu-2003',
    reference: `ACH-${YEAR}-003`,
    supplierId: 'sp-medina',
    supplierName: 'Établissement Medina Import',
    lines: [
      {
        productId: 'p-cuisiniere-iris',
        productName: 'Cuisinière Iris 5 feux inox',
        barcode: '6130010000079',
        quantity: 15,
        purchasePrice: 43000,
        salePrice: 55000,
        minQuantity: 5,
      },
      {
        productId: 'p-four-brandt',
        productName: 'Four encastrable Brandt 70L',
        barcode: '6130010000086',
        quantity: 10,
        purchasePrice: 39000,
        salePrice: 49500,
        minQuantity: 4,
      },
    ],
    total: 1035000,
    paid: 435000,
    payments: [{ id: 'pay-2003-a', amount: 435000, date: at(-19, 15), method: 'cash', note: 'Espèces' }],
    date: at(-21, 9),
    createdAt: at(-21, 9),
  },
  {
    id: 'pu-2004',
    reference: `ACH-${YEAR}-004`,
    supplierId: 'sp-global',
    supplierName: 'Global Home Appliances',
    lines: [
      {
        productId: 'p-micro-lg',
        productName: 'Micro-ondes LG 25L grill',
        barcode: '6130010000123',
        quantity: 20,
        purchasePrice: 21000,
        salePrice: 27500,
        minQuantity: 5,
      },
      {
        productId: 'p-filtre-eau',
        productName: 'Cartouche filtre à eau (6 mois)',
        barcode: '6130010000130',
        quantity: 60,
        purchasePrice: 1200,
        salePrice: 2400,
        minQuantity: 12,
        hasExpiration: true,
        expirationDate: day(18),
      },
    ],
    total: 492000,
    paid: 0,
    payments: [],
    date: at(-7, 13),
    createdAt: at(-7, 13),
  },
  {
    id: 'pu-2005',
    reference: `ACH-${YEAR}-005`,
    supplierId: 'sp-electrodz',
    supplierName: 'SARL Électro Distribution',
    lines: [
      {
        productId: 'p-refrig-lg',
        productName: 'Réfrigérateur LG InstaView 508L',
        barcode: '6130010000024',
        quantity: 4,
        purchasePrice: 152000,
        salePrice: 189000,
        minQuantity: 5,
      },
    ],
    total: 608000,
    paid: 608000,
    payments: [
      { id: 'pay-2005-a', amount: 608000, date: at(-2, 11), method: 'transfer', note: 'Réglé à la livraison' },
    ],
    date: at(-2, 11),
    createdAt: at(-2, 11),
  },
]

// ----------------------------------------------------------------------------
// Sales
//
// A mix of counter sales settled on the spot, a partially paid invoice, an
// unpaid one and two "vente par facilité" plans — one on schedule and one with
// an overdue monthly appointment, so the alerts panel is never empty.
// ----------------------------------------------------------------------------

const rawSales: Sale[] = [
  {
    id: 'sa-3001',
    reference: `VTE-${YEAR}-001`,
    clientId: 'c-benali',
    clientName: 'Karim Benali',
    lines: [
      {
        productId: 'p-refrig-condor',
        productName: 'Réfrigérateur Condor 420L No Frost',
        barcode: '6130010000017',
        quantity: 1,
        unitPrice: 96500,
      },
      {
        productId: 'p-micro-lg',
        productName: 'Micro-ondes LG 25L grill',
        barcode: '6130010000123',
        quantity: 1,
        unitPrice: 27500,
      },
    ],
    subtotal: 124000,
    discount: 4000,
    total: 120000,
    paid: 120000,
    payments: [{ id: 'vers-3001-a', amount: 120000, date: at(-46, 12), method: 'cash' }],
    date: at(-46, 12),
    createdAt: at(-46, 12),
  },
  {
    id: 'sa-3002',
    reference: `VTE-${YEAR}-002`,
    clientId: 'c-cafe',
    clientName: 'Café El Djazaïr',
    lines: [
      {
        productId: 'p-congel-beko',
        productName: 'Congélateur Beko 6 tiroirs',
        barcode: '6130010000031',
        quantity: 2,
        unitPrice: 82000,
      },
      {
        productId: 'p-clim-samsung',
        productName: 'Climatiseur Samsung 12000 BTU',
        barcode: '6130010000093',
        quantity: 2,
        unitPrice: 94000,
      },
    ],
    subtotal: 352000,
    discount: 12000,
    total: 340000,
    paid: 200000,
    payments: [
      { id: 'vers-3002-a', amount: 150000, date: at(-31, 10), method: 'transfer', note: 'Acompte' },
      { id: 'vers-3002-b', amount: 50000, date: at(-12, 16), method: 'cash' },
    ],
    date: at(-31, 10),
    createdAt: at(-31, 10),
  },
  {
    id: 'sa-3003',
    reference: `VTE-${YEAR}-003`,
    clientId: 'c-hadjar',
    clientName: 'Nadia Hadjar',
    lines: [
      {
        productId: 'p-lave-brandt',
        productName: 'Lave-linge Brandt 8 kg',
        barcode: '6130010000048',
        quantity: 1,
        unitPrice: 69900,
      },
    ],
    subtotal: 69900,
    discount: 0,
    total: 69900,
    paid: 69900,
    payments: [{ id: 'vers-3003-a', amount: 69900, date: at(-24, 15), method: 'card' }],
    date: at(-24, 15),
    createdAt: at(-24, 15),
  },
  // ---- Vente par facilité, on schedule -------------------------------------
  {
    id: 'sa-3004',
    reference: `VTE-${YEAR}-004`,
    clientId: 'c-mansouri',
    clientName: 'Sofiane Mansouri',
    lines: [
      {
        productId: 'p-refrig-lg',
        productName: 'Réfrigérateur LG InstaView 508L',
        barcode: '6130010000024',
        quantity: 1,
        unitPrice: 189000,
      },
      {
        productId: 'p-tv-samsung',
        productName: 'TV LED Samsung 55" 4K Crystal',
        barcode: '6130010000116',
        quantity: 1,
        unitPrice: 124000,
      },
    ],
    subtotal: 313000,
    discount: 13000,
    total: 300000,
    // `paid` and every `paidAmount` below are recomputed by `syncSale`.
    paid: 0,
    payments: [
      { id: 'vers-3004-a', amount: 60000, date: at(-63, 11), method: 'cash', note: 'Apport initial' },
      { id: 'vers-3004-b', amount: 40000, date: at(-33, 11), method: 'cash', installmentId: 'inst-3004-1' },
      { id: 'vers-3004-c', amount: 40000, date: at(-3, 11), method: 'cash', installmentId: 'inst-3004-2' },
    ],
    facility: {
      enabled: true,
      months: 6,
      downPayment: 60000,
      startDate: month(-2),
      installments: [
        { id: 'inst-3004-1', number: 1, dueDate: month(-2), amount: 40000, paidAmount: 0, status: 'pending' },
        { id: 'inst-3004-2', number: 2, dueDate: month(-1), amount: 40000, paidAmount: 0, status: 'pending' },
        { id: 'inst-3004-3', number: 3, dueDate: month(0), amount: 40000, paidAmount: 0, status: 'pending' },
        { id: 'inst-3004-4', number: 4, dueDate: month(1), amount: 40000, paidAmount: 0, status: 'pending' },
        { id: 'inst-3004-5', number: 5, dueDate: month(2), amount: 40000, paidAmount: 0, status: 'pending' },
        { id: 'inst-3004-6', number: 6, dueDate: month(3), amount: 40000, paidAmount: 0, status: 'pending' },
      ],
      createdAt: at(-63, 11),
    },
    date: at(-63, 11),
    createdAt: at(-63, 11),
  },
  // ---- Vente par facilité, behind schedule ---------------------------------
  {
    id: 'sa-3005',
    reference: `VTE-${YEAR}-005`,
    clientId: 'c-oliviers',
    clientName: 'Résidence Les Oliviers',
    lines: [
      {
        productId: 'p-clim-samsung',
        productName: 'Climatiseur Samsung 12000 BTU',
        barcode: '6130010000093',
        quantity: 4,
        unitPrice: 94000,
      },
    ],
    subtotal: 376000,
    discount: 16000,
    total: 360000,
    paid: 0,
    payments: [
      { id: 'vers-3005-a', amount: 90000, date: at(-28, 9), method: 'transfer', note: 'Apport initial' },
      { id: 'vers-3005-b', amount: 22500, date: at(-14, 9), method: 'transfer', installmentId: 'inst-3005-1' },
    ],
    facility: {
      enabled: true,
      months: 6,
      downPayment: 90000,
      startDate: day(-12),
      installments: [
        // Half-settled and its date has passed → the overdue payment alert.
        { id: 'inst-3005-1', number: 1, dueDate: day(-12), amount: 45000, paidAmount: 0, status: 'pending' },
        // Falls inside the 30-day window → the "échéance proche" alert.
        { id: 'inst-3005-2', number: 2, dueDate: day(4), amount: 45000, paidAmount: 0, status: 'pending' },
        { id: 'inst-3005-3', number: 3, dueDate: day(34), amount: 45000, paidAmount: 0, status: 'pending' },
        { id: 'inst-3005-4', number: 4, dueDate: day(64), amount: 45000, paidAmount: 0, status: 'pending' },
        { id: 'inst-3005-5', number: 5, dueDate: day(94), amount: 45000, paidAmount: 0, status: 'pending' },
        { id: 'inst-3005-6', number: 6, dueDate: day(124), amount: 45000, paidAmount: 0, status: 'pending' },
      ],
      createdAt: at(-28, 9),
    },
    date: at(-28, 9),
    createdAt: at(-28, 9),
  },
  {
    id: 'sa-3006',
    reference: `VTE-${YEAR}-006`,
    clientId: 'c-touati',
    clientName: 'Yasmine Touati',
    lines: [
      {
        productId: 'p-vaisselle-condor',
        productName: 'Lave-vaisselle Condor 12 couverts',
        barcode: '6130010000062',
        quantity: 1,
        unitPrice: 76500,
      },
      {
        productId: 'p-filtre-eau',
        productName: 'Cartouche filtre à eau (6 mois)',
        barcode: '6130010000130',
        quantity: 2,
        unitPrice: 2400,
      },
    ],
    subtotal: 81300,
    discount: 1300,
    total: 80000,
    // Nothing collected yet — an "impayée" row for the sales filters.
    paid: 0,
    payments: [],
    date: at(-9, 17),
    createdAt: at(-9, 17),
  },
  {
    id: 'sa-3007',
    reference: `VTE-${YEAR}-007`,
    // Walk-in sale with no client attached.
    clientId: null,
    clientName: 'Client de passage',
    lines: [
      {
        productId: 'p-cuisiniere-iris',
        productName: 'Cuisinière Iris 5 feux inox',
        barcode: '6130010000079',
        quantity: 1,
        unitPrice: 55000,
      },
      {
        productId: 'p-piles-lr20',
        productName: 'Pack piles alcalines LR20 (x4)',
        barcode: '6130010000147',
        quantity: 3,
        unitPrice: 750,
      },
    ],
    subtotal: 57250,
    discount: 250,
    total: 57000,
    paid: 57000,
    payments: [{ id: 'vers-3007-a', amount: 57000, date: at(-3, 11), method: 'cash' }],
    date: at(-3, 11),
    createdAt: at(-3, 11),
  },
  {
    id: 'sa-3008',
    reference: `VTE-${YEAR}-008`,
    clientId: 'c-benali',
    clientName: 'Karim Benali',
    lines: [
      {
        productId: 'p-four-brandt',
        productName: 'Four encastrable Brandt 70L',
        barcode: '6130010000086',
        quantity: 1,
        unitPrice: 49500,
      },
    ],
    subtotal: 49500,
    discount: 0,
    total: 49500,
    paid: 25000,
    payments: [{ id: 'vers-3008-a', amount: 25000, date: at(0, 9), method: 'cash', note: 'Acompte' }],
    // Dated today, so the dashboard's "ventes du jour" tile is never empty.
    date: at(0, 9),
    createdAt: at(0, 9),
  },
]

/** `paid` and the instalment allocation are derived, never hand-maintained. */
export const INITIAL_SALES: Sale[] = rawSales.map(syncSale)

// ----------------------------------------------------------------------------
// Workers
// ----------------------------------------------------------------------------

/** A salesperson: the shop floor, without the back office. */
const sellerPermissions = (): Permissions => ({
  dashboard: { enabled: true, actions: ['view'] },
  stock: { enabled: true, actions: ['view'] },
  pos: { enabled: true, actions: ['view', 'create', 'print'] },
  sales: { enabled: true, actions: ['view', 'create', 'print', 'pay'] },
  clients: { enabled: true, actions: ['view', 'create', 'edit'] },
})

/** The till: cash movements and collections, nothing else. */
const cashierPermissions = (): Permissions => ({
  dashboard: { enabled: true, actions: ['view'] },
  pos: { enabled: true, actions: ['view', 'create', 'print'] },
  sales: { enabled: true, actions: ['view', 'print', 'pay'] },
  caisse: { enabled: true, actions: ['view', 'create', 'edit', 'print'] },
  clients: { enabled: true, actions: ['view'] },
})

/** The stockroom: goods in and goods out. */
const stockKeeperPermissions = (): Permissions => ({
  dashboard: { enabled: true, actions: ['view'] },
  stock: { enabled: true, actions: ['view', 'create', 'edit', 'print'] },
  purchase: { enabled: true, actions: ['view', 'create', 'edit'] },
  suppliers: { enabled: true, actions: ['view', 'create', 'edit'] },
})

export const INITIAL_WORKERS: Worker[] = [
  {
    id: 'w-kaci',
    fullName: 'Amine Kaci',
    birthDate: '1994-03-17',
    idCard: '109458723',
    phone: '0661 90 11 22',
    role: 'Vendeur',
    hasSalary: true,
    salaryType: 'monthly',
    salaryAmount: 45000,
    hasAccount: true,
    email: 'vendeur@electropro.dz',
    username: 'vendeur',
    password: 'demo1234',
    permissions: sellerPermissions(),
    startDate: day(-540),
    active: true,
    advances: [
      { id: 'adv-kaci-1', date: day(-12), description: 'Avance sur salaire', amount: 8000, deducted: false },
    ],
    absences: [{ id: 'abs-kaci-1', date: day(-26), description: 'Absence non justifiée', cost: 1500 }],
    payments: [
      {
        id: 'wp-kaci-1',
        period: period(-1),
        baseSalary: 45000,
        absencesDeducted: 1500,
        advancesDeducted: 5000,
        amount: 38500,
        date: day(-31),
        note: 'Salaire du mois',
      },
    ],
    createdAt: at(-540, 9),
  },
  {
    id: 'w-cherif',
    fullName: 'Lina Cherif',
    birthDate: '1998-11-02',
    idCard: '118820441',
    phone: '0770 44 55 66',
    role: 'Caissier',
    hasSalary: true,
    salaryType: 'monthly',
    salaryAmount: 38000,
    hasAccount: true,
    email: 'caisse@electropro.dz',
    username: 'caisse',
    password: 'demo1234',
    permissions: cashierPermissions(),
    startDate: day(-300),
    active: true,
    advances: [],
    absences: [],
    payments: [
      {
        id: 'wp-cherif-1',
        period: period(-1),
        baseSalary: 38000,
        absencesDeducted: 0,
        advancesDeducted: 0,
        amount: 38000,
        date: day(-31),
      },
    ],
    createdAt: at(-300, 9),
  },
  {
    id: 'w-belkacem',
    fullName: 'Omar Belkacem',
    birthDate: '1989-06-25',
    idCard: '097331206',
    phone: '0555 77 88 00',
    role: 'Magasinier',
    hasSalary: true,
    salaryType: 'daily',
    salaryAmount: 2200,
    hasAccount: false,
    email: '',
    username: '',
    password: '',
    permissions: stockKeeperPermissions(),
    startDate: day(-410),
    active: true,
    advances: [
      { id: 'adv-belkacem-1', date: day(-45), description: 'Avance exceptionnelle', amount: 10000, deducted: true },
    ],
    absences: [
      { id: 'abs-belkacem-1', date: day(-18), description: 'Congé maladie', cost: 2200 },
      { id: 'abs-belkacem-2', date: day(-17), description: 'Congé maladie', cost: 2200 },
    ],
    payments: [],
    createdAt: at(-410, 9),
  },
  {
    id: 'w-slimani',
    fullName: 'Rachid Slimani',
    birthDate: '1985-01-14',
    idCard: '086112097',
    phone: '0699 12 34 56',
    role: 'Technicien',
    hasSalary: true,
    salaryType: 'monthly',
    salaryAmount: 52000,
    hasAccount: false,
    email: '',
    username: '',
    password: '',
    permissions: {
      dashboard: { enabled: true, actions: ['view'] },
      stock: { enabled: true, actions: ['view'] },
    },
    startDate: day(-620),
    active: true,
    advances: [],
    absences: [],
    payments: [
      {
        id: 'wp-slimani-1',
        period: period(-1),
        baseSalary: 52000,
        absencesDeducted: 0,
        advancesDeducted: 0,
        amount: 52000,
        date: day(-31),
      },
    ],
    createdAt: at(-620, 9),
  },
  {
    id: 'w-meddour',
    fullName: 'Saïd Meddour',
    birthDate: '1996-09-08',
    idCard: '115003877',
    phone: '0540 66 77 88',
    role: 'Vendeur',
    hasSalary: false,
    salaryType: 'monthly',
    salaryAmount: 0,
    hasAccount: false,
    email: '',
    username: '',
    password: '',
    permissions: {},
    startDate: day(-200),
    // Archived — gives the employees list an inactive row to filter on.
    active: false,
    advances: [],
    absences: [],
    payments: [],
    createdAt: at(-200, 9),
  },
]

// ----------------------------------------------------------------------------
// Expenses
// ----------------------------------------------------------------------------

export const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'e-loyer-1',
    name: 'Loyer du local',
    description: 'Loyer mensuel du magasin et du dépôt.',
    amount: 85000,
    date: day(-32),
    createdAt: at(-32, 9),
  },
  {
    id: 'e-loyer-2',
    name: 'Loyer du local',
    description: 'Loyer mensuel du magasin et du dépôt.',
    amount: 85000,
    date: day(-2),
    createdAt: at(-2, 9),
  },
  {
    id: 'e-elec',
    name: 'Facture Sonelgaz',
    description: 'Électricité et gaz — facture bimestrielle.',
    amount: 24500,
    date: day(-15),
    createdAt: at(-15, 10),
  },
  {
    id: 'e-transport',
    name: 'Transport & livraison',
    description: 'Location d’un camion pour les livraisons clients.',
    amount: 18000,
    date: day(-11),
    createdAt: at(-11, 16),
  },
  {
    id: 'e-pub',
    name: 'Publicité locale',
    description: 'Affiches et sponsoring de la page Facebook du magasin.',
    amount: 12000,
    date: day(-6),
    createdAt: at(-6, 13),
  },
  {
    id: 'e-entretien',
    name: 'Entretien vitrine',
    description: 'Nettoyage et réparation de l’enseigne lumineuse.',
    amount: 7500,
    date: day(-1),
    createdAt: at(-1, 12),
  },
]

// ----------------------------------------------------------------------------
// Caisse — manual cash movements on top of what the sales generate
// ----------------------------------------------------------------------------

export const INITIAL_CAISSE: CaisseTransaction[] = [
  {
    id: 'cx-fond',
    type: 'deposit',
    amount: 150000,
    description: 'Fond de caisse initial',
    date: day(-40),
    createdAt: at(-40, 8),
  },
  {
    id: 'cx-banque-1',
    type: 'withdrawal',
    amount: 120000,
    description: 'Versement à la banque (BNA)',
    date: day(-22),
    createdAt: at(-22, 16),
  },
  {
    id: 'cx-apport',
    type: 'deposit',
    amount: 200000,
    description: 'Apport du gérant',
    date: day(-14),
    createdAt: at(-14, 9),
  },
  {
    id: 'cx-banque-2',
    type: 'withdrawal',
    amount: 80000,
    description: 'Versement à la banque (BNA)',
    date: day(-5),
    createdAt: at(-5, 16),
  },
  {
    id: 'cx-divers',
    type: 'withdrawal',
    amount: 6500,
    description: 'Achat de fournitures de bureau',
    date: day(-2),
    createdAt: at(-2, 11),
  },
  {
    id: 'cx-today',
    type: 'deposit',
    amount: 30000,
    description: 'Recette comptoir du matin',
    date: day(0),
    createdAt: at(0, 11),
  },
]

// ----------------------------------------------------------------------------
// Store settings — pre-filled so invoices print with a real letterhead
// ----------------------------------------------------------------------------

export const INITIAL_SETTINGS: StoreSettings = {
  logo: '',
  name: 'ElectroPro Altech',
  description: 'Vente et installation d’appareils électroménagers',
  email: 'contact@electropro.dz',
  phone: '0555 12 34 56',
  address: '15, rue des Frères Bouadou, Birkhadem, Alger',
  nif: '000216001234567',
  nis: '000216009876543',
  article: '16001234567',
  rc: '16/00-1234567 B 24',
  currency: 'DA',
}

// ----------------------------------------------------------------------------
// Demo accounts
//
// There is no authentication server: signing in is a lookup in this list. The
// administrator is the account behind the "Accès Démo Admin" button on the
// login page; the two others mirror employees so the permission system can be
// exercised without touching anything remote.
// ----------------------------------------------------------------------------

export const DEMO_ADMIN: AppUser = {
  id: 'u-admin-demo',
  fullName: 'Administrateur Démo',
  username: 'admin',
  email: 'admin@electropro.dz',
  password: 'demo1234',
  role: 'Administrateur',
  permissions: 'ALL',
  isDemo: true,
}

export const DEMO_USERS: AppUser[] = [
  DEMO_ADMIN,
  {
    id: 'w-kaci',
    fullName: 'Amine Kaci',
    username: 'vendeur',
    email: 'vendeur@electropro.dz',
    password: 'demo1234',
    role: 'Vendeur',
    permissions: sellerPermissions(),
    isDemo: true,
  },
  {
    id: 'w-cherif',
    fullName: 'Lina Cherif',
    username: 'caisse',
    email: 'caisse@electropro.dz',
    password: 'demo1234',
    role: 'Caissier',
    permissions: cashierPermissions(),
    isDemo: true,
  },
]

/** The permission map a newly created administrator starts from. */
export const ADMIN_PERMISSIONS = fullPermissions()
