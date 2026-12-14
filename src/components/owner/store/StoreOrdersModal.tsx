'use client'

import React, { useState, useEffect } from 'react'
import { X, Package, Clock, CheckCircle2, Truck, AlertCircle, ShoppingBag } from 'lucide-react'
import { getOwnerOrdersAction } from '@/app/actions/store'
import { formatCurrency } from '@/lib/utils/currency'

interface StoreOrdersModalProps {
  isOpen: boolean
  onClose: () => void
}

interface OrderItem {
  id: string
  quantity: number
  unit_price: number
  item_type: string
  products: {
    id: string
    name: string
    image_url: string | null
    category: string | null
  } | null
}

interface Order {
  id: string
  status: string
  total_amount: number
  payment_method: string
  shipping_address: string | null
  created_at: string
  order_items: OrderItem[]
}

const STATUS_MAP: Record<string, { label: string; color: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = {
  paid: { label: 'Pagado', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  completed: { label: 'Completado', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  pending: { label: 'Pendiente', color: 'bg-amber-50 text-amber-700 border-amber-200', icon: Clock },
  shipped: { label: 'En camino', color: 'bg-blue-50 text-blue-700 border-blue-200', icon: Truck },
  cancelled: { label: 'Cancelado', color: 'bg-rose-50 text-rose-700 border-rose-200', icon: AlertCircle },
}

export function StoreOrdersModal({ isOpen, onClose }: StoreOrdersModalProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return

    let isMounted = true
    setLoading(true)
    setError(null)

    getOwnerOrdersAction()
      .then((res) => {
        if (!isMounted) return
        if (res.success && res.data) {
          setOrders(res.data)
        } else {
          setError(res.error || 'No se pudieron cargar los pedidos')
        }
      })
      .catch((err) => {
        if (!isMounted) return
        setError(err instanceof Error ? err.message : 'Error inesperado')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] border border-slate-100">
        {/* Cabecera */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
              <Package size={18} />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base" style={{ fontFamily: 'var(--vp-font-display)' }}>
                Mis Pedidos de Tienda
              </h3>
              <p className="text-xs text-slate-500">Historial de compras y estado de envíos</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer border-none bg-transparent"
            aria-label="Cerrar modal de pedidos"
          >
            <X size={18} />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {loading && (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <div className="w-7 h-7 border-2 border-vp-coral border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-medium">Cargando tus pedidos...</p>
            </div>
          )}

          {!loading && error && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!loading && !error && orders.length === 0 && (
            <div className="py-12 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <ShoppingBag size={28} />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-slate-800 text-sm">Aún no tienes pedidos</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Tus compras de alimentos, medicamentos y accesorios se mostrarán aquí una vez completadas.
                </p>
              </div>
            </div>
          )}

          {!loading && !error && orders.length > 0 && (
            <div className="space-y-3">
              {orders.map((order) => {
                const statusConfig = STATUS_MAP[order.status] || {
                  label: order.status,
                  color: 'bg-slate-100 text-slate-700 border-slate-200',
                  icon: Package,
                }
                const StatusIcon = statusConfig.icon
                const orderDate = new Date(order.created_at).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })

                return (
                  <div
                    key={order.id}
                    className="p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-slate-300 transition-all space-y-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono text-slate-400">
                          Orden #{order.id.slice(0, 8).toUpperCase()}
                        </span>
                        <p className="text-xs text-slate-500">{orderDate}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full border ${statusConfig.color}`}
                      >
                        <StatusIcon size={12} />
                        <span>{statusConfig.label}</span>
                      </span>
                    </div>

                    {/* Items list */}
                    <div className="divide-y divide-slate-100 border-y border-slate-100 py-1">
                      {order.order_items?.map((item) => (
                        <div key={item.id} className="py-2 flex items-center justify-between text-xs gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.products?.image_url ? (
                              <img
                                src={item.products.image_url}
                                alt={item.products.name || 'Producto'}
                                className="w-8 h-8 rounded-lg object-cover bg-slate-50 shrink-0 border border-slate-100"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                                <Package size={14} />
                              </div>
                            )}
                            <div className="truncate">
                              <p className="font-semibold text-slate-800 truncate">
                                {item.products?.name || 'Producto de tienda'}
                              </p>
                              <span className="text-[10px] text-slate-400">Cant: {item.quantity}</span>
                            </div>
                          </div>
                          <span className="font-bold text-slate-900 shrink-0">
                            {formatCurrency(item.unit_price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Resumen inferior */}
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-[11px] text-slate-500">
                        {order.shipping_address
                          ? `Envío: ${order.shipping_address}`
                          : 'Retiro en clínica veterinaria'}
                      </span>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total</span>
                        <span className="text-sm font-black text-slate-950">
                          {formatCurrency(Number(order.total_amount))}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
