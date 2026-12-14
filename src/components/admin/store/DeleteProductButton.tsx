'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { deleteProductAction } from '@/app/actions/store'

export default function DeleteProductButton({ id, name }: { id: string; name: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleDelete = async () => {
    if (!confirm(`¿Estás seguro de borrar "${name}"? Esta acción no se puede deshacer.`)) {
      return
    }

    setLoading(true)
    try {
      const res = await deleteProductAction(id)
      if (!res.success) {
        alert(`Error al eliminar: ${res.error}`)
      } else {
        if ('warning' in res && res.warning) {
          alert(res.warning)
        }
        router.refresh()
      }
    } catch (err) {
      console.error(err)
      alert('Error al intentar eliminar el producto.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="p-2 text-vp-muted hover:text-vp-danger-fg transition border rounded-lg hover:bg-gray-50"
      style={{ cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1 }}
      title="Eliminar producto"
    >
      <Trash2 size={15} />
    </button>
  )
}
