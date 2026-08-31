import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Product } from '@/types'
import { INITIAL_PRODUCTS, INITIAL_BRANDS, INITIAL_CATEGORIES } from '@/data/initialData'
import { uid } from '@/utils/helpers'

interface ProductState {
  products: Product[]
  brands: string[]
  categories: string[]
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
    (set) => ({
      products: INITIAL_PRODUCTS,
      brands: INITIAL_BRANDS,
      categories: INITIAL_CATEGORIES,

      addProduct: (data) => {
        const product: Product = { ...data, id: uid('p'), createdAt: new Date().toISOString() }
        set((s) => ({ products: [product, ...s.products] }))
        return product
      },

      updateProduct: (id, data) =>
        set((s) => ({ products: s.products.map((p) => (p.id === id ? { ...p, ...data } : p)) })),

      deleteProduct: (id) => set((s) => ({ products: s.products.filter((p) => p.id !== id) })),

      receiveStock: (productId, qty, patch) =>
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
        })),

      reduceStock: (productId, qty) =>
        set((s) => ({
          products: s.products.map((p) =>
            p.id === productId ? { ...p, quantity: Math.max(0, p.quantity - qty) } : p,
          ),
        })),

      addBrand: (name) =>
        set((s) => (s.brands.includes(name) ? s : { brands: [...s.brands, name] })),

      addCategory: (name) =>
        set((s) => (s.categories.includes(name) ? s : { categories: [...s.categories, name] })),
    }),
    { name: 'electropro-demo-products' },
  ),
)
