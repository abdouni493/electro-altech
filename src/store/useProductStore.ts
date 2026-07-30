import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Product } from '@/types'
import { INITIAL_PRODUCTS, INITIAL_BRANDS, INITIAL_CATEGORIES } from '@/data/initialData'
import db from '@/utils/api'
import { sync, pull, reconcile, reconcileNames } from '@/utils/sync'
import { uid } from '@/utils/helpers'

interface ProductState {
  products: Product[]
  brands: string[]
  categories: string[]
  loadFromServer?: () => Promise<void>
  addProduct: (data: Omit<Product, 'id' | 'createdAt'>) => Product
  updateProduct: (id: string, data: Partial<Product>) => void
  deleteProduct: (id: string) => void
  /** Increase stock + refresh prices/min (and optional expiration) after a purchase line. */
  receiveStock: (
    productId: string,
    qty: number,
    patch: {
      purchasePrice: number
      salePrice: number
      minQuantity: number
      hasExpiration?: boolean
      expirationDate?: string
    },
  ) => void
  /** Decrease stock after a sale. */
  reduceStock: (productId: string, qty: number) => void
  addBrand: (name: string) => void
  addCategory: (name: string) => void
}

export const useProductStore = create<ProductState>()(
  persist(
    (set, get) => ({
      products: INITIAL_PRODUCTS,
      brands: INITIAL_BRANDS,
      categories: INITIAL_CATEGORIES,

      loadFromServer: async () => {
        const [products, categories, brands] = await Promise.all([
          pull('produits', db.products.list),
          pull('catégories', db.taxonomy.categories),
          pull('marques', db.taxonomy.brands),
        ])
        set((s) => ({
          products: reconcile(s.products, products, 'products.save', 'produit'),
          categories: reconcileNames(
            s.categories,
            categories,
            'taxonomy.addCategory',
            'catégorie',
          ),
          brands: reconcileNames(s.brands, brands, 'taxonomy.addBrand', 'marque'),
        }))
      },

      addProduct: (data) => {
        const product: Product = { ...data, id: uid('p'), createdAt: new Date().toISOString() }
        set((s) => ({ products: [product, ...s.products] }))
        sync('produit créé', 'products.save', product)
        return product
      },

      updateProduct: (id, data) => {
        set((s) => ({ products: s.products.map((p) => (p.id === id ? { ...p, ...data } : p)) }))
        const product = get().products.find((p) => p.id === id)
        if (product) sync('produit modifié', 'products.save', product)
      },

      deleteProduct: (id) => {
        set((s) => ({ products: s.products.filter((p) => p.id !== id) }))
        sync('produit supprimé', 'products.remove', id)
      },

      receiveStock: (productId, qty, patch) => {
        set((s) => ({
          products: s.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  quantity: p.quantity + qty,
                  purchasePrice: patch.purchasePrice,
                  salePrice: patch.salePrice,
                  minQuantity: patch.minQuantity,
                  ...(patch.hasExpiration !== undefined
                    ? { hasExpiration: patch.hasExpiration }
                    : {}),
                  ...(patch.hasExpiration
                    ? { expirationDate: patch.expirationDate }
                    : patch.hasExpiration === false
                      ? { expirationDate: undefined }
                      : {}),
                }
              : p,
          ),
        }))
        const product = get().products.find((p) => p.id === productId)
        if (product) sync('entrée de stock', 'products.save', product)
      },

      reduceStock: (productId, qty) => {
        set((s) => ({
          products: s.products.map((p) =>
            p.id === productId ? { ...p, quantity: Math.max(0, p.quantity - qty) } : p,
          ),
        }))
        const product = get().products.find((p) => p.id === productId)
        if (product) sync('sortie de stock', 'products.save', product)
      },

      addBrand: (name) =>
        set((s) => {
          if (s.brands.includes(name)) return s
          sync('marque ajoutée', 'taxonomy.addBrand', name)
          return { brands: [...s.brands, name] }
        }),

      addCategory: (name) =>
        set((s) => {
          if (s.categories.includes(name)) return s
          sync('catégorie ajoutée', 'taxonomy.addCategory', name)
          return { categories: [...s.categories, name] }
        }),
    }),
    { name: 'electropro-products' },
  ),
)
