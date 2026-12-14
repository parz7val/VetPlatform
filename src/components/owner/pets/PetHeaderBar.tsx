'use client'

import { useState, useRef, useEffect } from 'react'
import { MoreHorizontal, FileText, ClipboardList, Camera, Sparkles, Trash2, Edit2 } from 'lucide-react'
import BackLink from '@/components/shared/BackLink'

interface PetHeaderBarProps {
  onEdit: () => void
  onOpenHistorial: () => void
  onOpenDocs: () => void
  onOpenGallery: () => void
  onOpenRecipes: () => void
  onDelete: () => void
}

export default function PetHeaderBar({
  onEdit,
  onOpenHistorial,
  onOpenDocs,
  onOpenGallery,
  onOpenRecipes,
  onDelete
}: PetHeaderBarProps) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className="pet-header-bar-container">
      <header className="pet-header-bar">
        <BackLink fallbackHref="/owner/dashboard" className="pet-header-back" aria-label="Volver al inicio" hideLabel />
        <h2 className="pet-header-title">Perfil de la mascota</h2>
        <div className="pet-header-menu-container" ref={menuRef}>
          <button 
            onClick={() => setOpen(!open)}
            className="pet-header-more"
            aria-label="Más opciones"
          >
            <MoreHorizontal size={24} strokeWidth={2} />
          </button>
          
          {open && (
            <div className="pet-header-dropdown">
              <button onClick={() => { onEdit(); setOpen(false) }} className="pet-header-dropdown-item">
                <Edit2 size={16} />
                <span>Editar ficha</span>
              </button>
              <button onClick={() => { onOpenHistorial(); setOpen(false) }} className="pet-header-dropdown-item">
                <ClipboardList size={16} />
                <span>Historial de consultas</span>
              </button>
              <button onClick={() => { onOpenDocs(); setOpen(false) }} className="pet-header-dropdown-item">
                <FileText size={16} />
                <span>Documentos</span>
              </button>
              <button onClick={() => { onOpenGallery(); setOpen(false) }} className="pet-header-dropdown-item">
                <Camera size={16} />
                <span>Galería de fotos</span>
              </button>
              <button onClick={() => { onOpenRecipes(); setOpen(false) }} className="pet-header-dropdown-item">
                <Sparkles size={16} className="text-vp-info-fg" />
                <span>Home nutrition</span>
              </button>
              <div className="pet-header-dropdown-divider" />
              <button 
                onClick={() => { onDelete(); setOpen(false) }} 
                className="pet-header-dropdown-item text-vp-danger-fg"
              >
                <Trash2 size={16} />
                <span>Eliminar mascota</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <style>{`
        .pet-header-bar-container {
          position: sticky;
          top: 0;
          z-index: 45;
          background: var(--vp-white);
          border-bottom: var(--vp-border-width) solid var(--vp-border);
          width: 100%;
        }
        .pet-header-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
          max-width: 960px;
          margin: 0 auto;
          height: 52px;
          box-sizing: border-box;
        }
        .pet-header-back, .pet-header-more {
          background: transparent;
          border: none;
          color: var(--vp-ink);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 6px;
          border-radius: 50%;
          transition: background var(--vp-t-fast);
          text-decoration: none;
        }
        .pet-header-back:hover, .pet-header-more:hover {
          background: var(--vp-surface);
        }
        .pet-header-title {
          font-family: var(--vp-font-display);
          font-size: 17px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0;
          text-align: center;
        }
        .pet-header-menu-container {
          position: relative;
        }
        .pet-header-dropdown {
          position: absolute;
          right: 0;
          top: calc(100% + 8px);
          background: var(--vp-white);
          border: var(--vp-border-width) solid var(--vp-border-md);
          border-radius: var(--vp-r-md);
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05);
          width: 210px;
          padding: 6px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          z-index: 100;
        }
        .pet-header-dropdown-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border: none;
          background: transparent;
          border-radius: var(--vp-r-sm);
          color: var(--vp-ink);
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 500;
          cursor: pointer;
          width: 100%;
          text-align: left;
          transition: background var(--vp-t-fast);
        }
        .pet-header-dropdown-item:hover {
          background: var(--vp-surface);
        }
        .pet-header-dropdown-item svg {
          color: var(--vp-muted);
          transition: color var(--vp-t-fast);
        }
        .pet-header-dropdown-item:hover svg {
          color: var(--vp-ink);
        }
        .pet-header-dropdown-item.text-vp-danger-fg {
          color: var(--vp-danger-fg);
        }
        .pet-header-dropdown-item.text-vp-danger-fg svg {
          color: var(--vp-danger-fg);
        }
        .pet-header-dropdown-item.text-vp-danger-fg:hover {
          background: var(--vp-danger);
        }
        .pet-header-dropdown-divider {
          height: 1px;
          background: var(--vp-border);
          margin: 4px 6px;
        }
      `}</style>
    </div>
  )
}
