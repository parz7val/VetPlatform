'use client'

import React, { useState } from 'react'
import { FileText, ShieldCheck, MessageSquare } from 'lucide-react'
import type { Product } from '@/types'

interface ProductSpecsTabsProps {
  product: Product
  reviewsCount: number
  childrenReviews: React.ReactNode
}

export function ProductSpecsTabs({
  product,
  reviewsCount,
  childrenReviews,
}: ProductSpecsTabsProps) {
  const [activeTab, setActiveTab] = useState<'desc' | 'specs' | 'reviews'>('desc')
  const currentStock = product.stock_quantity ?? 99

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
      {/* Cabecera de Tabs */}
      <div className="flex border-b border-slate-200 bg-slate-50/70 p-1 overflow-x-auto scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveTab('desc')}
          className={`flex-1 min-w-[110px] py-2.5 px-3 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none ${
            activeTab === 'desc' 
              ? 'bg-white text-slate-900 shadow-xs' 
              : 'text-slate-500 hover:text-slate-800 bg-transparent'
          }`}
        >
          <FileText size={14} className={activeTab === 'desc' ? 'text-vp-coral' : 'text-slate-400'} />
          <span>Descripción</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('specs')}
          className={`flex-1 min-w-[110px] py-2.5 px-3 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none ${
            activeTab === 'specs' 
              ? 'bg-white text-slate-900 shadow-xs' 
              : 'text-slate-500 hover:text-slate-800 bg-transparent'
          }`}
        >
          <ShieldCheck size={14} className={activeTab === 'specs' ? 'text-vp-coral' : 'text-slate-400'} />
          <span>Ficha Técnica</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reviews')}
          className={`flex-1 min-w-[110px] py-2.5 px-3 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none ${
            activeTab === 'reviews' 
              ? 'bg-white text-slate-900 shadow-xs' 
              : 'text-slate-500 hover:text-slate-800 bg-transparent'
          }`}
        >
          <MessageSquare size={14} className={activeTab === 'reviews' ? 'text-vp-coral' : 'text-slate-400'} />
          <span>Opiniones ({reviewsCount})</span>
        </button>
      </div>

      {/* Contenido de Tabs */}
      <div className="p-4 sm:p-8">
        {activeTab === 'desc' && (
          <div className="space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed animate-in fade-in">
            <h3 className="text-sm font-extrabold text-slate-900">Detalles del Producto</h3>
            <p className="whitespace-pre-line">
              {product.description || 'Producto de alta calidad seleccionado para el cuidado, confort y bienestar integral de tu mascota.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="font-bold text-slate-900 block text-xs">Especie Destino</span>
                <span className="text-slate-500 capitalize text-[11px]">{product.species === 'cat' ? 'Gatos' : 'Perros y cachorros'}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="font-bold text-slate-900 block text-xs">Tipo de Venta</span>
                <span className="text-slate-500 text-[11px]">Venta libre / Asesoría</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="font-bold text-slate-900 block text-xs">Conservación</span>
                <span className="text-slate-500 text-[11px]">Lugar fresco (&lt; 25°C)</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'specs' && (
          <div className="space-y-4 text-xs sm:text-sm text-slate-600 animate-in fade-in">
            <h3 className="text-sm font-extrabold text-slate-900">Especificaciones Sanitarias</h3>
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden text-xs">
              <div className="flex justify-between p-3 bg-slate-50 font-medium">
                <span className="text-slate-500">Categoría</span>
                <span className="font-bold text-slate-900">{product.category}</span>
              </div>
              <div className="flex justify-between p-3 bg-white font-medium">
                <span className="text-slate-500">Disponibilidad</span>
                <span className="font-bold text-emerald-600">{currentStock} unidades</span>
              </div>
              <div className="flex justify-between p-3 bg-slate-50 font-medium">
                <span className="text-slate-500">Tiempo de Entrega</span>
                <span className="font-bold text-slate-900">35-45 minutos</span>
              </div>
              <div className="flex justify-between p-3 bg-white font-medium">
                <span className="text-slate-500">Registro Sanitario</span>
                <span className="font-mono text-slate-700 text-[11px]">ES-VET-{product.id.slice(0, 6).toUpperCase()}</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="animate-in fade-in">
            {childrenReviews}
          </div>
        )}
      </div>
    </div>
  )
}
