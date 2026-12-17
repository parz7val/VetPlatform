'use client'

import { useState, useEffect, useRef } from 'react'
import type { VetOnboardingData } from '@/types'
import { processProfileStep, getOnboardingPreviewUrlAction } from '@/app/actions/vet-onboarding'
import FileUploadField from './FileUploadField'
import InfoCard from './InfoCard'
import { Sparkles } from 'lucide-react'

interface Props {
  initialData: Partial<VetOnboardingData>
  onNext: (data: Partial<VetOnboardingData>) => void
  onError: (msg: string) => void
}

export default function StepCompleteProfile({ initialData, onNext, onError }: Props) {
  // Strip ?pos= suffix if present from stored url
  const rawInitial = (initialData.avatar_url || '').split('?')[0]
  const rawPos = (initialData.avatar_url || '').includes('?pos=')
    ? (initialData.avatar_url as string).split('?pos=')[1].split(',')
    : ['50', '50']

  const [avatarStoragePath, setAvatarStoragePath] = useState(rawInitial)
  const [signedAvatarUrl, setSignedAvatarUrl]     = useState<string | null>(null)
  const [posX, setPosX] = useState(Number(rawPos[0]))
  const [posY, setPosY] = useState(Number(rawPos[1]))
  const [bio, setBio]   = useState(initialData.bio || '')
  const [loading, setLoading] = useState(false)

  // Drag-to-pan uses refs to avoid re-renders during drag
  const isDragging = useRef(false)
  const dragStart  = useRef({ x: 0, y: 0 })

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDragging.current = true
    dragStart.current  = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current) return
    const dx = e.clientX - dragStart.current.x
    const dy = e.clientY - dragStart.current.y
    dragStart.current = { x: e.clientX, y: e.clientY }
    setPosX(prev => Math.min(100, Math.max(0, prev - dx * 0.5)))
    setPosY(prev => Math.min(100, Math.max(0, prev - dy * 0.5)))
  }
  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDragging.current = false;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
  }

  // Generate a signed URL for private storage buckets; pass through external HTTP URLs directly
  useEffect(() => {
    let active = true
    if (!avatarStoragePath) { setSignedAvatarUrl(null); return }
    if (avatarStoragePath.startsWith('http')) {
      setSignedAvatarUrl(avatarStoragePath)
      return
    }
    getOnboardingPreviewUrlAction(avatarStoragePath).then(url => {
      if (active && url) setSignedAvatarUrl(url)
    })
    return () => { active = false }
  }, [avatarStoragePath])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (bio.length > 500) { onError('La descripción no puede exceder los 500 caracteres.'); return }
    setLoading(true)
    try {
      const submitData = {
        avatar_url: avatarStoragePath
          ? `${avatarStoragePath}?pos=${Math.round(posX)},${Math.round(posY)}`
          : '',
        bio: bio.trim()
      }
      const res = await processProfileStep(submitData)
      if (!res.success) throw new Error(res.error)
      onNext(submitData)
    } catch (err: any) {
      onError(err.message || 'Error al guardar el perfil')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full h-full flex flex-col md:flex-row gap-10">
      <div className="flex-1 max-w-lg">
        <div className="mb-8">
          <h2 className="text-[28px] font-bold text-[var(--vp-ink)] mb-2">Completa tu perfil</h2>
          <p className="text-[15px] text-gray-500">
            Esta información será visible para los dueños de mascotas en la plataforma.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* ── Foto de perfil ── */}
          {avatarStoragePath ? (
            /* Avatar uploaded: show draggable circular preview only */
            <div className="flex flex-col items-center gap-2">
              <div
                className="cursor-grab active:cursor-grabbing touch-none select-none"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-100 border-4 border-white shadow-md pointer-events-none">
                  {signedAvatarUrl ? (
                    <img
                      src={signedAvatarUrl}
                      alt="Foto de perfil"
                      className="w-full h-full object-cover"
                      style={{ objectPosition: `${posX}% ${posY}%` }}
                      draggable={false}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23ccc"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>'
                      }}
                    />
                  ) : (
                    <div className="w-full h-full animate-pulse bg-gray-200" />
                  )}
                </div>
              </div>
              <p className="text-[11px] text-gray-400">Arrastra la foto para ajustar el encuadre</p>
              <button
                type="button"
                onClick={() => {
                  setAvatarStoragePath('')
                  setSignedAvatarUrl(null)
                  setPosX(50)
                  setPosY(50)
                }}
                className="text-xs text-gray-400 hover:text-[var(--vp-coral)] underline underline-offset-2 transition-colors"
              >
                Cambiar foto
              </button>
            </div>
          ) : (
            /* No avatar yet: show upload field with null currentUrl to prevent FileUploadField
               from loading its own preview that would conflict */
            <FileUploadField
              key="avatar-upload"
              label="Foto de perfil"
              accept="image/png, image/jpeg, image/webp"
              maxSizeMB={5}
              bucketName="pet-files"
              folderName="avatars"
              onUploadComplete={(url) => {
                setAvatarStoragePath(url)
                setPosX(50)
                setPosY(50)
              }}
              currentUrl={null}
              description="Sube una foto clara y profesional de tu rostro"
            />
          )}

          {/* ── Bio ── */}
          <div>
            <div className="flex items-center gap-3 mb-2">
              <label className="text-[15px] font-bold text-[var(--vp-ink)]">
                Descripción profesional (Bio)
              </label>
              <span className="bg-[var(--vp-coral-soft)] text-[var(--vp-coral)] text-[10px] uppercase font-bold px-2 py-0.5 rounded-full tracking-wide">
                Recomendado
              </span>
            </div>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="vp-input min-h-[120px] resize-y bg-white w-full transition-all duration-200 hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
              placeholder="Hola, soy veterinario/a especializado/a en..."
              maxLength={500}
            />
            <div className="flex justify-between mt-1">
              <span className="text-xs text-gray-500">
                Menciona tu enfoque, filosofía o experiencia relevante.
              </span>
              <span className={`text-xs ${bio.length >= 480 ? 'text-red-500 font-medium' : 'text-gray-400'}`}>
                {bio.length}/500
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end mt-12 pt-6">
            <button type="submit" disabled={loading} className="vp-btn vp-btn-primary py-3 px-8 rounded-lg">
              {loading ? 'Guardando...' : 'Continuar →'}
            </button>
          </div>
        </form>
      </div>

      <div className="hidden md:block w-[300px] pt-12">
        <InfoCard icon={<Sparkles size={24} />} title="Atrae más clientes">
          Un perfil completo con una buena foto y descripción profesional aumenta las reservas hasta en un 40%.
        </InfoCard>
      </div>
    </div>
  )
}
