'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { uploadProductImageAction, updateProductAction } from '@/app/actions/store'
import { ShoppingBag, Upload, Loader2, X, AlertCircle, Image as ImageIcon } from 'lucide-react'
import BackLink from '@/components/shared/BackLink'
import { VpSelect } from '@/components/shared/VpSelect'
import type { Product } from '@/types'

export default function EditProductForm({ product }: { product: Product }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  // Existing images fetched from DB
  const [existingImages, setExistingImages] = useState<string[]>(() => {
    if (product.images && product.images.length > 0) {
      return product.images
    }
    return product.image_url ? [product.image_url] : []
  })

  // Newly selected files to upload
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [newPreviews, setNewPreviews] = useState<string[]>([])

  // Badge tags state
  const [tags, setTags] = useState<string[]>(() => {
    return product.badge ? product.badge.split(',').map(t => t.trim()).filter(Boolean) : []
  })
  const [tagInput, setTagInput] = useState('')

  // Detect whether initial category matches one of the defaults
  const isDefaultCategory = ['Comida', 'Salud', 'Juguetes'].includes(product.category)

  const [form, setForm] = useState({
    name: product.name,
    description: product.description || '',
    price: product.price.toString(),
    category: isDefaultCategory ? product.category : 'custom',
    customCategory: isDefaultCategory ? '' : product.category,
    species: product.species,
    badge: product.badge || '',
    is_active: product.is_active,
  })

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target
    setForm(prev => ({ ...prev, [name]: checked }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files) {
      const addedFiles: File[] = []
      const addedPreviews: string[] = []

      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        if (file.size > 5 * 1024 * 1024) {
          alert(`La imagen "${file.name}" supera el límite de 5MB.`)
          continue
        }
        if (!file.type.startsWith('image/')) {
          alert(`El archivo "${file.name}" no es una imagen válida.`)
          continue
        }
        addedFiles.push(file)
        addedPreviews.push(URL.createObjectURL(file))
      }

      setNewFiles(prev => [...prev, ...addedFiles])
      setNewPreviews(prev => [...prev, ...addedPreviews])
    }
  }

  const handleRemoveImage = (index: number) => {
    if (index < existingImages.length) {
      // Remove from existing images
      setExistingImages(prev => prev.filter((_, i) => i !== index))
    } else {
      // Remove from newly added files
      const relativeIndex = index - existingImages.length
      setNewFiles(prev => prev.filter((_, i) => i !== relativeIndex))
      setNewPreviews(prev => {
        const target = prev[relativeIndex]
        if (target && target.startsWith('blob:')) {
          URL.revokeObjectURL(target)
        }
        return prev.filter((_, i) => i !== relativeIndex)
      })
    }
  }

  // Tags Helper Functions
  const addTag = (val: string) => {
    const clean = val.replace(/,/g, '').trim()
    if (clean && !tags.includes(clean)) {
      const updatedTags = [...tags, clean]
      setTags(updatedTags)
      setForm(prev => ({ ...prev, badge: updatedTags.join(', ') }))
    }
    setTagInput('')
  }

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const val = tagInput.trim()
      if (val) {
        addTag(val)
      }
    } else if (e.key === ',') {
      e.preventDefault()
      const val = tagInput.trim()
      if (val) {
        addTag(val)
      }
    }
  }

  const handleTagBlur = () => {
    const val = tagInput.trim()
    if (val) {
      addTag(val)
    }
  }

  const handleRemoveTag = (tagToRemove: string) => {
    const updatedTags = tags.filter(t => t !== tagToRemove)
    setTags(updatedTags)
    setForm(prev => ({ ...prev, badge: updatedTags.join(', ') }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const uploadedUrls: string[] = []

      // 1. Upload new files via Server Action
      for (const file of newFiles) {
        const fd = new FormData()
        fd.append('file', file)
        const uploadRes = await uploadProductImageAction(fd)

        if (!uploadRes.success || !uploadRes.url) {
          throw new Error(`Error al subir la imagen "${file.name}": ${uploadRes.error || 'Error desconocido'}`)
        }

        uploadedUrls.push(uploadRes.url)
      }

      // Combine existing kept images with newly uploaded ones
      const finalImages = [...existingImages, ...uploadedUrls]
      const primaryImageUrl = finalImages.length > 0 ? finalImages[0] : null

      // 2. Update product via Server Action
      const finalCategory = form.category === 'custom' ? form.customCategory : form.category
      if (!finalCategory.trim()) {
        throw new Error('Debes indicar una categoría válida.')
      }

      const updateRes = await updateProductAction(product.id, {
        name: form.name,
        description: form.description || null,
        price: parseFloat(form.price),
        image_url: primaryImageUrl,
        images: finalImages,
        category: finalCategory.trim(),
        species: form.species as any,
        badge: form.badge || null,
        is_active: form.is_active,
      })

      if (!updateRes.success) {
        throw new Error(updateRes.error || 'Error al guardar los cambios')
      }

      router.push('/admin/store')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar los cambios')
      setLoading(false)
    }
  }

  const inputClass = "w-full px-4 py-3 rounded-lg border text-sm outline-none transition focus:border-vp-coral focus:ring-pf focus:ring-2"
  const inputStyle = { borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', background: '#fff' }

  // Combined preview array
  const allPreviews = [...existingImages, ...newPreviews]

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-vp-bg">
      <div className="w-full max-w-4xl my-8">
        <div className="bg-white rounded-2xl border p-8 shadow-sm" style={{ borderColor: 'var(--vp-border)' }}>
          
          <BackLink fallbackHref="/admin/store" fallbackLabel="Volver a la lista" 
            className="text-xs mb-6 inline-flex items-center gap-1 hover:text-vp-coral text-vp-muted transition" />

          <h1 className="text-2xl font-bold mb-1 flex items-center gap-2" style={{ color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
            <ShoppingBag size={24} className="text-vp-coral" />
            Editar Producto
          </h1>
          <p className="text-sm mb-6 text-vp-muted">Modifica los detalles del artículo existente en el catálogo de la tienda.</p>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="text-sm p-4 rounded-xl bg-vp-danger/10 text-vp-danger flex items-start gap-2 border border-vp-danger/20">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              
              {/* Left Column: Product Data */}
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium mb-1.5 text-vp-ink">Nombre del producto *</label>
                  <input
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleInputChange}
                    required
                    className={inputClass}
                    style={inputStyle}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1.5 text-vp-ink">Precio *</label>
                    <div className="relative">
                      <input
                        type="number"
                        name="price"
                        value={form.price}
                        onChange={handleInputChange}
                        required
                        min="0"
                        step="0.01"
                        className={inputClass}
                        style={inputStyle}
                      />
                      <span className="absolute right-3 top-3 text-sm text-vp-muted">€</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1.5 text-vp-ink">Especie objetivo *</label>
                    <VpSelect
                      name="species"
                      value={form.species}
                      onChange={v => setForm(prev => ({ ...prev, species: v as typeof prev.species }))}
                      options={[
                        { value: 'dog', label: 'Perro' },
                        { value: 'cat', label: 'Gato' },
                        { value: 'bird', label: 'Ave' },
                        { value: 'rabbit', label: 'Conejo' },
                        { value: 'other', label: 'Otro' },
                      ]}
                    />
                  </div>
                </div>

                {/* Badge tags chip editor */}
                <div>
                  <label className="block text-sm font-medium mb-1.5 text-vp-ink">Etiquetas destacadas</label>
                  <div 
                    className="flex flex-wrap gap-2 p-2 rounded-lg border bg-white focus-within:border-vp-coral focus-within:ring-pf focus-within:ring-2 transition min-h-[46px]" 
                    style={{ borderColor: 'var(--vp-border)' }}
                  >
                    {tags.map((tag, idx) => (
                      <span 
                        key={idx} 
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-vp-coral/10 text-vp-coral"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="hover:bg-vp-coral/20 rounded-full p-0.5 transition"
                        >
                          <X size={10} />
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      onBlur={handleTagBlur}
                      placeholder={tags.length === 0 ? "Escribe etiqueta y presiona Enter o coma..." : ""}
                      className="flex-1 min-w-[120px] bg-transparent border-0 p-0 text-sm outline-none focus:ring-0"
                      style={{ color: 'var(--vp-ink)' }}
                    />
                  </div>
                  <p className="text-xs text-vp-muted mt-1.5">
                    Escribe una etiqueta (ej: <strong>Top Ventas</strong> o <strong>Oferta</strong>) y presiona <strong>Enter</strong> o <strong>coma (,)</strong> para añadirla.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1.5 text-vp-ink">Categoría *</label>
                    <VpSelect
                      name="category"
                      value={form.category}
                      onChange={v => setForm(prev => ({ ...prev, category: v }))}
                      options={[
                        { value: 'Comida', label: 'Comida' },
                        { value: 'Salud', label: 'Salud' },
                        { value: 'Juguetes', label: 'Juguetes' },
                        { value: 'custom', label: 'Otra... (especificar)' },
                      ]}
                    />
                  </div>

                  {form.category === 'custom' && (
                    <div>
                      <label className="block text-sm font-medium mb-1.5 text-vp-ink">Especificar Categoría *</label>
                      <input
                        type="text"
                        name="customCategory"
                        value={form.customCategory}
                        onChange={handleInputChange}
                        required
                        className={inputClass}
                        style={inputStyle}
                        placeholder="ej. Accesorios, Higiene"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Multiple Images Gallery */}
              <div className="flex flex-col">
                <div className="mb-2">
                  <label className="block text-sm font-medium text-vp-ink">Galería de imágenes del producto</label>
                  <p className="text-xs text-vp-muted">Sube una o varias imágenes. La primera foto será la principal de portada.</p>
                </div>
                
                {/* Images grid list */}
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {allPreviews.map((preview, index) => (
                    <div key={index} className="aspect-square rounded-xl border relative overflow-hidden group shadow-sm bg-gray-50 border-gray-200">
                      <img src={preview} alt={`preview-${index}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(index)}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition"
                        title="Eliminar imagen"
                      >
                        <X size={14} />
                      </button>
                      {index === 0 && (
                        <div className="absolute bottom-0 inset-x-0 bg-vp-coral text-white text-[9px] font-bold text-center py-1 flex items-center justify-center gap-1">
                          <ImageIcon size={10} />
                          Portada
                        </div>
                      )}
                    </div>
                  ))}
                  
                  {/* Upload box */}
                  <div className="aspect-square border-2 border-dashed rounded-xl flex flex-col items-center justify-center cursor-pointer hover:bg-vp-coral/5 hover:border-vp-coral transition relative overflow-hidden bg-gray-50 border-gray-300">
                    <Upload size={22} className="text-vp-coral mb-1" />
                    <span className="text-[10px] font-bold text-vp-coral text-center px-1">Subir Foto</span>
                    <span className="text-[8px] text-vp-muted mt-0.5 text-center px-1">Hasta 5MB</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileChange}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      title="Haz clic para seleccionar múltiples imágenes"
                    />
                  </div>
                </div>

                <div className="mt-auto bg-gray-50 rounded-xl p-4 border border-gray-100">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="is_active"
                      name="is_active"
                      checked={form.is_active}
                      onChange={handleCheckboxChange}
                      className="w-4 h-4 rounded text-vp-coral focus:ring-pf cursor-pointer"
                    />
                    <div>
                      <label htmlFor="is_active" className="text-sm font-semibold text-vp-ink cursor-pointer">
                        Habilitar producto
                      </label>
                      <p className="text-xs text-vp-muted">El producto será visible de inmediato en las tiendas de veterinarios y dueños.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5 text-vp-ink">Descripción del producto</label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleInputChange}
                rows={4}
                className={inputClass}
                style={{ ...inputStyle, resize: 'none' }}
                placeholder="Describe el producto (detalles, ingredientes, modo de uso, etc.)"
              />
            </div>

            <div className="flex gap-4 pt-5 border-t" style={{ borderColor: 'var(--vp-border)' }}>
              <BackLink fallbackHref="/admin/store" fallbackLabel="Cancelar" hideIcon
                className="flex-1 py-3 text-sm font-semibold rounded-lg border text-center transition hover:bg-gray-50 text-vp-ink"
                style={{ borderColor: 'var(--vp-border)' }} />
              <button
                type="submit"
                disabled={loading}
                className="vp-btn vp-btn-primary flex-1 justify-center py-3 text-sm font-semibold"
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin mr-2" size={16} /> Guardando...
                  </>
                ) : 'Guardar Cambios'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
