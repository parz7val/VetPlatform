// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { StatusBadge } from '../status-badge'
import { Skeleton, SkeletonText, SkeletonCard } from '../skeleton'
import { SearchInput } from '../search-input'
import { EmptyState } from '../empty-state'
import { ToastProvider, useToast } from '../toast'
import { ConfirmDialog } from '../confirm-dialog'
import { Calendar } from 'lucide-react'

describe('UI Primitives Suite', () => {
  describe('StatusBadge', () => {
    it('renders known appointment statuses with correct labels', () => {
      render(<StatusBadge status="confirmed" />)
      expect(screen.getByText('Confirmada')).toBeInTheDocument()
    })

    it('renders custom label override when provided', () => {
      render(<StatusBadge status="pending" label="En espera" />)
      expect(screen.getByText('En espera')).toBeInTheDocument()
    })

    it('renders dot indicator when showDot is true', () => {
      const { container } = render(<StatusBadge status="confirmed" showDot />)
      const dot = container.querySelector('[aria-hidden="true"]')
      expect(dot).toBeInTheDocument()
    })

    it('gracefully handles unknown status', () => {
      render(<StatusBadge status="custom_state" />)
      expect(screen.getByText('custom_state')).toBeInTheDocument()
    })
  })

  describe('Skeleton', () => {
    it('renders base skeleton with pulse animation class', () => {
      const { container } = render(<Skeleton className="w-20 h-5" />)
      const el = container.firstElementChild
      expect(el).toHaveClass('animate-pulse')
      expect(el).toHaveClass('w-20')
    })

    it('renders SkeletonText with specified line count', () => {
      const { container } = render(<SkeletonText lines={4} />)
      const lines = container.querySelectorAll('.animate-pulse')
      expect(lines.length).toBe(4)
    })

    it('renders SkeletonCard with avatar', () => {
      const { container } = render(<SkeletonCard hasAvatar={true} />)
      const circular = container.querySelector('.rounded-full')
      expect(circular).toBeInTheDocument()
    })
  })

  describe('SearchInput', () => {
    it('renders with placeholder and value', () => {
      render(<SearchInput value="test search" onChange={() => {}} placeholder="Buscar..." />)
      expect(screen.getByPlaceholderText('Buscar...')).toHaveValue('test search')
    })

    it('calls onClear when clear button is clicked', () => {
      const handleClear = vi.fn()
      render(<SearchInput value="test" onChange={() => {}} onClear={handleClear} />)
      const clearBtn = screen.getByRole('button', { name: /limpiar búsqueda/i })
      fireEvent.click(clearBtn)
      expect(handleClear).toHaveBeenCalledTimes(1)
    })

    it('renders loading spinner when isLoading is true', () => {
      const { container } = render(<SearchInput value="" onChange={() => {}} isLoading />)
      const spinner = container.querySelector('.animate-spin')
      expect(spinner).toBeInTheDocument()
    })
  })

  describe('EmptyState', () => {
    it('renders title, description and icon', () => {
      render(
        <EmptyState
          icon={Calendar}
          title="Sin citas registradas"
          description="Aún no hay citas para mostrar."
        />
      )
      expect(screen.getByText('Sin citas registradas')).toBeInTheDocument()
      expect(screen.getByText('Aún no hay citas para mostrar.')).toBeInTheDocument()
    })

    it('triggers action callback on button click', () => {
      const handleClick = vi.fn()
      render(
        <EmptyState
          title="Sin elementos"
          action={{ label: 'Crear nuevo', onClick: handleClick }}
        />
      )
      const button = screen.getByRole('button', { name: /crear nuevo/i })
      fireEvent.click(button)
      expect(handleClick).toHaveBeenCalledTimes(1)
    })
  })

  describe('ToastProvider & useToast', () => {
    function ToastTrigger() {
      const { toast } = useToast()
      return (
        <button type="button" onClick={() => toast('Operación completada', 'success')}>
          Disparar toast
        </button>
      )
    }

    it('renders and dismisses toast notifications via context', () => {
      render(
        <ToastProvider>
          <ToastTrigger />
        </ToastProvider>
      )

      fireEvent.click(screen.getByRole('button', { name: /disparar toast/i }))
      expect(screen.getByText('Operación completada')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /cerrar notificación/i }))
      expect(screen.queryByText('Operación completada')).not.toBeInTheDocument()
    })
  })

  describe('ConfirmDialog', () => {
    it('renders dialog and invokes confirm/cancel callbacks', () => {
      const onConfirm = vi.fn()
      const onCancel = vi.fn()

      render(
        <ConfirmDialog
          open={true}
          title="Vaciar historial"
          description="Esta acción no se puede deshacer."
          confirmLabel="Vaciar"
          variant="danger"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )

      expect(screen.getByRole('alertdialog')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Vaciar' }))
      expect(onConfirm).toHaveBeenCalledTimes(1)

      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
      expect(onCancel).toHaveBeenCalledTimes(1)
    })
  })
})
