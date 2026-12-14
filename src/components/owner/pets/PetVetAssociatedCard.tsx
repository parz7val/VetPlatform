'use client'

import Link from 'next/link'
import { Phone, Store, MessageSquare, User } from 'lucide-react'
import type { AssociatedVet } from '@/types'

interface PetVetAssociatedCardProps {
  vet: AssociatedVet | null
  petId: string
}

export default function PetVetAssociatedCard({ vet }: PetVetAssociatedCardProps) {
  
  if (!vet) {
    return (
      <div className="pet-vet-card vp-card">
        <h3 className="pet-vet-title">Veterinario asociado</h3>
        <div className="pet-vet-empty-state">
          <div className="pet-vet-empty-icon">
            <Store size={24} />
          </div>
          <p className="pet-vet-empty-text">Aún no tienes un veterinario asociado para esta mascota.</p>
          <a href="/directorio" className="pet-vet-empty-btn">
            Buscar veterinario
          </a>
        </div>
        <style>{`
          .pet-vet-title {
            font-family: var(--vp-font-display);
            font-size: 16px;
            font-weight: 700;
            color: var(--vp-ink);
            margin: 0 0 16px 0;
          }
          .pet-vet-empty-state {
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            padding: 16px 0;
          }
          .pet-vet-empty-icon {
            width: 48px;
            height: 48px;
            border-radius: 50%;
            background: var(--vp-surface);
            color: var(--vp-muted);
            display: flex;
            align-items: center;
            justify-content: center;
            margin-bottom: 12px;
          }
          .pet-vet-empty-text {
            font-size: 13.5px;
            color: var(--vp-muted);
            margin: 0 0 16px 0;
            line-height: 1.4;
          }
          .pet-vet-empty-btn {
            background: var(--vp-coral-soft);
            color: var(--vp-coral-dark);
            border: none;
            padding: 10px 20px;
            border-radius: var(--vp-r-sm);
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            text-decoration: none;
            transition: background var(--vp-t-fast);
          }
          .pet-vet-empty-btn:hover {
            background: var(--vp-coral-mid);
          }
        `}</style>
      </div>
    )
  }

  const initials = vet.full_name?.[0]?.toUpperCase() ?? '👤'

  return (
    <div className="pet-vet-card vp-card">
      <h3 className="pet-vet-title">Veterinario asociado</h3>
      
      <div className="pet-vet-content">
        <div className="pet-vet-left">
          {vet.avatar_url ? (
            <img src={vet.avatar_url} alt={vet.full_name} className="pet-vet-avatar" />
          ) : (
            <div className="pet-vet-avatar-placeholder">{initials}</div>
          )}
          
          <div className="pet-vet-info">
            <h4 className="pet-vet-name">{vet.full_name}</h4>
            <p className="pet-vet-clinic">Veterinario Independiente</p>
            
            {vet.phone && (
              <div className="pet-vet-contact-row">
                <Phone size={13} className="contact-icon" />
                <a href={`tel:${vet.phone}`} className="contact-link">{vet.phone}</a>
              </div>
            )}
          </div>
        </div>
        
        <div className="pet-vet-right">
          <Link 
            href={`/owner/messages?vetId=${vet.id}`}
            className="pet-vet-chat-btn"
          >
            <MessageSquare size={14} />
            Chat
          </Link>
          <Link 
            href={`/directorio/vets/${vet.id}`}
            className="pet-vet-profile-btn"
          >
            <User size={14} />
            Ver perfil
          </Link>
        </div>
      </div>

      <style>{`
        .pet-vet-card {
          width: 100%;
          box-sizing: border-box;
        }
        .pet-vet-title {
          font-family: var(--vp-font-display);
          font-size: 16px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0 0 16px 0;
        }
        .pet-vet-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
        }
        .pet-vet-left {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          flex: 1;
          min-w: 240px;
        }
        .pet-vet-avatar {
          width: 64px;
          height: 64px;
          border-radius: 50%;
          object-fit: cover;
          border: 1.5px solid var(--vp-border);
          flex-shrink: 0;
        }
        .pet-vet-avatar-placeholder {
          width: 64px;
          height: 64px;
          border-radius: 50%;
          background: var(--vp-surface);
          color: var(--vp-muted);
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 20px;
          border: 1.5px solid var(--vp-border);
          flex-shrink: 0;
        }
        .pet-vet-info {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .pet-vet-name {
          font-size: 15px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0;
        }
        .pet-vet-clinic {
          font-size: 13px;
          font-weight: 500;
          color: var(--vp-info-fg);
          margin: 0 0 6px 0;
        }
        .pet-vet-contact-row {
          display: flex;
          align-items: center;
          gap: 6px;
          color: var(--vp-muted);
          font-size: 12.5px;
        }
        .align-start {
          align-items: flex-start;
        }
        .mt-0.5 {
          margin-top: 2px;
        }
        .contact-icon {
          color: var(--vp-hint);
          flex-shrink: 0;
        }
        .contact-link {
          color: inherit;
          text-decoration: none;
          font-weight: 500;
        }
        .contact-link:hover {
          color: var(--vp-ink);
          text-decoration: underline;
        }
        .contact-text {
          line-height: 1.3;
          font-weight: 400;
        }
        .pet-vet-right {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .pet-vet-chat-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          background: var(--vp-coral);
          color: #ffffff;
          border: none;
          padding: 9px 18px;
          border-radius: var(--vp-r-pill);
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          text-decoration: none;
          transition: background var(--vp-t-fast), transform 0.1s;
          white-space: nowrap;
        }
        .pet-vet-chat-btn:hover {
          background: var(--vp-coral-dark);
        }
        .pet-vet-profile-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          background: var(--vp-surface);
          color: var(--vp-ink);
          border: 1px solid var(--vp-border);
          padding: 9px 18px;
          border-radius: var(--vp-r-pill);
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          text-decoration: none;
          transition: background var(--vp-t-fast), transform 0.1s;
          white-space: nowrap;
        }
        .pet-vet-profile-btn:hover {
          background: var(--vp-border);
        }
        
        @media (max-width: 480px) {
          .pet-vet-content {
            flex-direction: column;
            align-items: stretch;
          }
          .pet-vet-right {
            width: 100%;
            flex-direction: row;
          }
          .pet-vet-chat-btn, .pet-vet-profile-btn {
            flex: 1;
            padding: 10px;
          }
        }
      `}</style>
    </div>
  )
}
