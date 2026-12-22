'use client'

import { useState } from 'react'
import { ChevronLeft, Clock, Star } from 'lucide-react'

export type PetRecipe = {
  id: string
  title: string
  subtitle: string
  type: 'comida_natural' | 'snack'
  prep_time: number
  rating: number
  emoji: string
  ingredients: string[]
  preparation: string[]
  nutritional_tip: string
}

export function PetRecipeDetail({ recipe, onBack }: { recipe: PetRecipe; onBack: () => void }) {
  const [activeTab, setActiveTab] = useState<'ingredients' | 'preparation'>('ingredients')

  return (
    <>
      <button
        onClick={onBack}
        className="border-none bg-transparent cursor-pointer flex items-center gap-1.5 text-vp-coral font-semibold text-[14px] p-0 pb-4 -ml-0.5"
      >
        <ChevronLeft size={18} strokeWidth={2.5} />Volver
      </button>

      <div className="flex gap-3.5 items-start mb-5">
        <div className="w-[72px] h-[72px] rounded-[18px] bg-vp-coral-soft flex items-center justify-center text-[36px] shrink-0">
          {recipe.emoji}
        </div>
        <div className="flex-1">
          <p className="text-[17px] font-extrabold text-vp-ink m-[0_0_4px] font-display leading-tight">
            {recipe.title}
          </p>
          <p className="text-[13px] text-vp-muted m-[0_0_8px] leading-snug">{recipe.subtitle}</p>
          <div className="flex items-center gap-2.5">
            <span className="flex items-center gap-1 text-[12px] text-vp-muted font-semibold">
              <Clock size={13} strokeWidth={2} />{recipe.prep_time} min
            </span>
            <span className="flex gap-px">
              {[1, 2, 3, 4, 5].map(s => (
                <Star key={s} size={13} strokeWidth={0} fill={s <= recipe.rating ? '#FBBF24' : '#E5E7EB'} />
              ))}
            </span>
          </div>
        </div>
      </div>

      <div className="flex bg-vp-surface rounded-xl p-[3px] mb-3.5">
        <button
          className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${
            activeTab === 'ingredients' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'
          }`}
          onClick={() => setActiveTab('ingredients')}
        >
          Ingredientes
        </button>
        <button
          className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${
            activeTab === 'preparation' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'
          }`}
          onClick={() => setActiveTab('preparation')}
        >
          Preparación
        </button>
      </div>

      <div className="bg-vp-white rounded-2xl p-[14px_16px] mb-1">
        {activeTab === 'ingredients'
          ? recipe.ingredients.map((ing, i) => (
              <div
                key={i}
                className={`flex gap-2.5 pb-2.5 mb-[10px] ${
                  i < recipe.ingredients.length - 1 ? 'border-b border-vp-bg' : 'mb-0 !pb-0'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-vp-coral shrink-0 mt-[5px]" />
                <p className="text-[14px] text-vp-ink m-0 leading-relaxed">{ing}</p>
              </div>
            ))
          : recipe.preparation.map((step, i) => (
              <div
                key={i}
                className={`flex gap-3 pb-3 mb-[12px] ${
                  i < recipe.preparation.length - 1 ? 'border-b border-vp-bg' : 'mb-0 !pb-0'
                }`}
              >
                <span className="w-[22px] h-[22px] rounded-full bg-vp-coral-soft text-vp-coral text-[11px] font-extrabold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <p className="text-[14px] text-vp-ink m-0 leading-relaxed">{step}</p>
              </div>
            ))}
      </div>

      <div className="bg-[#FFF8E7] rounded-2xl p-[14px_16px] mt-3.5">
        <p className="text-[13px] font-bold text-[#B45309] m-[0_0_6px] flex items-center gap-1.5">
          💡 Consejo nutricional
        </p>
        <p className="text-[13px] text-vp-ink leading-relaxed m-0">{recipe.nutritional_tip}</p>
      </div>
    </>
  )
}
