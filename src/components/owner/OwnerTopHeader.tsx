'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { 
  Menu, X, Calendar, ClipboardList, Laptop, BriefcaseMedical, User, 
  Users, Settings, ChevronDown, ChevronUp, LogOut, Lock, CheckCircle, 
  Mail, ThumbsUp, FileText, Bell, CreditCard, Shield, ShieldCheck, FileCheck, Info
} from 'lucide-react'
import DirectorioNotificationsBell from '@/components/owner/DirectorioNotificationsBell'
import PetSelectorModal from '@/components/owner/dashboard/PetSelectorModal'
import { useOwnerData } from '@/components/owner/providers/OwnerDataContext'
import { useRouter } from 'next/navigation'
import { logoutAction } from '@/app/actions/auth'

interface OwnerTopHeaderProps {
  profileId: string
  fullName?: string | null
  avatarUrl?: string | null
  isTester?: boolean
}

const MENU_SECTIONS = [
  {
    id: 'citas',
    title: 'Citas',
    icon: Calendar,
    children: [
      { label: 'Pedir cita', href: '/owner/appointments/book' },
      { label: 'Mis citas', href: '/owner/appointments' },
      { label: 'Consentimientos informados', disabled: true }
    ]
  },
  {
    id: 'informes',
    title: 'Informes y resultados',
    icon: ClipboardList,
    children: [
      { label: 'Recetas e informes', action: 'pet-docs' },
      { label: 'Compartir historia clínica', disabled: true }
    ]
  },
  {
    id: 'servicios',
    title: 'Servicios vetplatform',
    icon: Laptop,
    children: [
      { label: 'Tips de salud y recomendaciones', href: '/owner/store' },
      { label: 'Home nutrition', action: 'pet-recipes' }
    ]
  },
  {
    id: 'recetas',
    title: 'Mis recetas',
    icon: BriefcaseMedical,
    children: [
      { label: 'Receta electrónica privada', action: 'pet-docs' }
    ]
  },
  { divider: true },
  {
    id: 'info',
    title: 'Información personal',
    icon: User,
    children: [
      { label: 'Documentos de identificación', icon: FileText, href: '/owner/profile' },
      { label: 'Planes de Salud', icon: ShieldCheck, href: '/owner/plans' },
      { label: 'Gestionar Notificaciones', icon: Bell, href: '/owner/notifications' },
      { label: 'Datos del paciente', icon: Info, action: 'pet-profile' },
      { label: 'Mis facturas', icon: CreditCard, href: '/owner/facturas' },
      { label: 'Actividad aseguradora', icon: Shield, href: '/owner/profile' },
      { label: 'Consentimiento de acceso a información clínica', icon: FileCheck, href: '/owner/profile' }
    ]
  },
  {
    id: 'atencion',
    title: 'Atención al paciente',
    icon: Users,
    href: '/owner/support'
  },
  {
    id: 'ajustes',
    title: 'Ajustes',
    icon: Settings,
    children: [
      { label: 'Privacidad y seguridad', icon: Lock, href: '/owner/settings' },
      { label: 'Dispositivos de confianza', icon: CheckCircle, href: '/owner/settings' },
      { label: 'Cambiar contraseña', icon: Lock, href: '/owner/settings' },
      { label: 'Cambiar email', icon: Mail, href: '/owner/settings' },
      { label: 'Recomendar app', icon: ThumbsUp, href: '/owner/settings' }
    ]
  }
]

export default function OwnerTopHeader({ profileId, fullName, avatarUrl, isTester }: OwnerTopHeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [openSection, setOpenSection] = useState<string | null>(null)
  const [petSelectorAction, setPetSelectorAction] = useState<'pet-docs' | 'pet-profile' | 'pet-recipes' | null>(null)
  const router = useRouter()
  const { pets } = useOwnerData()

  const handleLogout = async () => {
    await logoutAction()
  }

  const toggleSection = (id: string) => {
    setOpenSection(openSection === id ? null : id)
  }

  const handleActionClick = (action: 'pet-docs' | 'pet-profile' | 'pet-recipes') => {
    if (!pets || pets.length === 0) {
      router.push('/owner/pets/new')
      setDrawerOpen(false)
      return
    }
    if (pets.length === 1) {
      const petId = pets[0].id
      if (action === 'pet-docs') router.push(`/owner/pets/${petId}?tab=docs`)
      else if (action === 'pet-profile') router.push(`/owner/pets/${petId}`)
      else if (action === 'pet-recipes') router.push(`/owner/pets/${petId}?tab=recetas`)
      setDrawerOpen(false)
      return
    }
    setPetSelectorAction(action)
  }

  const handlePetSelected = (petId: string) => {
    const action = petSelectorAction
    setPetSelectorAction(null)
    setDrawerOpen(false)
    if (action === 'pet-docs') {
      router.push(`/owner/pets/${petId}?tab=docs`)
    } else if (action === 'pet-profile') {
      router.push(`/owner/pets/${petId}`)
    } else if (action === 'pet-recipes') {
      router.push(`/owner/pets/${petId}?tab=recetas`)
    }
  }

  return (
    <>
      <header 
        className="owner-top-header"
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          background: 'var(--vp-white)',
          paddingTop: 'max(env(safe-area-inset-top, 0px), 12px)',
          paddingBottom: '12px',
          paddingLeft: '16px',
          paddingRight: '16px',
          borderBottom: 'var(--vp-border-width) solid var(--vp-border)',
          position: 'sticky',
          top: 0,
          zIndex: 50,
          width: '100%',
        }}
      >
        <div 
          style={{
            maxWidth: 960, margin: '0 auto',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            width: '100%',
            position: 'relative'
          }}
        >
          {/* Menu Button (Left) */}
          <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <button 
              onClick={() => setDrawerOpen(true)} 
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-ink)'
              }}
              aria-label="Abrir menú"
            >
              <Menu size={24} strokeWidth={2.5} />
            </button>
          </div>

          {/* Brand/Logo Info (Center) */}
          <Link 
            href="/owner/dashboard" 
            style={{ 
              position: 'absolute',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex', 
              alignItems: 'center', 
              textDecoration: 'none' 
            }}
          >
            <img 
              src="/logo-vp-horizontal.svg" 
              alt="VetPlatform" 
              style={{ 
                height: 30, 
                width: 'auto', 
                objectFit: 'contain'
              }} 
            />
          </Link>

          {/* Actions (Right) */}
          <div style={{ display: 'flex', alignItems: 'center', flex: 1, justifyContent: 'flex-end', gap: 8 }}>
            {isTester && (
              <span 
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  padding: '3px 8px',
                  borderRadius: 12,
                  backgroundColor: '#f3e8ff',
                  color: '#7e22ce',
                  border: '1px solid #d8b4fe',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  lineHeight: 1.2
                }}
                title="Modo Tester Activo"
              >
                🧪 Tester
              </span>
            )}
            <DirectorioNotificationsBell profileId={profileId} />
          </div>
        </div>
      </header>
      <style>{`
        .vp-hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .vp-hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      {/* ── LATERAL SLIDE-OUT DRAWER ── */}
      {drawerOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100 }}>
          <div onClick={() => setDrawerOpen(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)' }} />
          <div style={{
            position: 'absolute', top: 0, left: 0, bottom: 0,
            width: '85vw', maxWidth: 320,
            background: 'var(--vp-white)',
            boxShadow: '4px 0 24px rgba(0,0,0,0.12)',
            display: 'flex', flexDirection: 'column',
            paddingTop: 'env(safe-area-inset-top)',
            paddingBottom: 'env(safe-area-inset-bottom)'
          }}>
            <div style={{ 
              padding: '20px 20px 16px', 
              background: 'var(--vp-coral)', 
              color: 'white', 
              position: 'relative',
              borderRadius: '0 0 0 0'
            }}>
               <button 
                  onClick={() => setDrawerOpen(false)} 
                  style={{ position: 'absolute', top: 14, right: 14, background: 'rgba(255,255,255,0.15)', border: 'none', color: 'white', cursor: 'pointer', width: 28, height: 28, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={16} strokeWidth={2.5} />
                </button>
               <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                 {avatarUrl ? (
                   <img src={avatarUrl} alt="Avatar" style={{ width: 40, height: 40, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.6)', objectFit: 'cover' }} />
                 ) : (
                   <div style={{ width: 40, height: 40, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.25)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700, letterSpacing: '-0.5px' }}>
                     {fullName ? fullName.substring(0,2).toUpperCase() : 'P'}
                   </div>
                 )}
                 <div>
                   <div style={{ fontSize: 11, opacity: 0.75, fontWeight: 500, letterSpacing: '0.03em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
                     Tutor
                     {isTester && (
                       <span style={{ backgroundColor: 'rgba(255,255,255,0.25)', color: 'white', padding: '1px 6px', borderRadius: 6, fontSize: 9, fontWeight: 700 }}>
                         TESTER
                       </span>
                     )}
                   </div>
                   <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>{fullName}</div>
                 </div>
               </div>
            </div>

            <div className="vp-hide-scrollbar" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', padding: '16px 0' }}>
              {MENU_SECTIONS.map((section, i) => {
                if (section.divider) {
                  return <div key={`div-${i}`} style={{ height: 1, backgroundColor: 'var(--vp-border)', margin: '12px 20px' }} />
                }
                
                const isOpen = openSection === section.id
                const Icon = section.icon!
                
                if (section.href) {
                   return (
                     <Link
                       key={section.id}
                       href={section.href}
                       onClick={() => setDrawerOpen(false)}
                       style={{ display: 'flex', alignItems: 'center', padding: '13px 20px', color: 'var(--vp-ink)', textDecoration: 'none', fontWeight: 500, fontSize: 14, gap: 12 }}
                     >
                       <Icon size={18} strokeWidth={1.75} style={{ color: 'var(--vp-coral)', flexShrink: 0 }} />
                       {section.title}
                     </Link>
                   )
                }

                return (
                  <div key={section.id}>
                    <button 
                      onClick={() => toggleSection(section.id!)}
                       style={{ 
                         width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                         padding: '13px 20px', background: 'transparent', border: 'none', 
                         color: 'var(--vp-ink)', fontWeight: 500, fontSize: 14, cursor: 'pointer',
                         gap: 12
                       }}
                    >
                       <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                         <Icon size={18} strokeWidth={1.75} style={{ color: 'var(--vp-coral)', flexShrink: 0 }} />
                        {section.title}
                      </div>
                       {isOpen ? <ChevronUp size={16} strokeWidth={2} color="var(--vp-muted)" /> : <ChevronDown size={16} strokeWidth={2} color="var(--vp-muted)" />}
                    </button>
                    
                    {isOpen && section.children && (
                      <div style={{ padding: '4px 20px 20px 52px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {section.children.map((child, j) => {
                          if ('action' in child && child.action) {
                            return (
                              <button
                                key={j}
                                onClick={() => handleActionClick(child.action as 'pet-docs' | 'pet-profile' | 'pet-recipes')}
                                style={{ display: 'flex', alignItems: 'center', color: 'var(--vp-ink)', background: 'none', border: 'none', padding: 0, fontSize: 13, fontWeight: 400, cursor: 'pointer', textAlign: 'left' }}
                              >
                                {(child as any).icon && React.createElement((child as any).icon, { size: 15, style: { marginRight: 10 } })}
                                {child.label}
                              </button>
                            )
                          }
                          if ('disabled' in child && child.disabled) {
                            return (
                              <span
                                key={j}
                                style={{ display: 'flex', alignItems: 'center', color: 'var(--vp-hint)', fontSize: 13, fontWeight: 400, cursor: 'not-allowed' }}
                              >
                                {(child as any).icon && React.createElement((child as any).icon, { size: 15, style: { marginRight: 10 } })}
                                {child.label}
                                <span style={{ fontSize: 10, marginLeft: 6, background: 'var(--vp-surface)', padding: '2px 6px', borderRadius: 8, color: 'var(--vp-muted)' }}>Próximamente</span>
                              </span>
                            )
                          }
                          return (
                            <Link 
                              key={j} 
                              href={(child as any).href}
                              onClick={() => setDrawerOpen(false)}
                              style={{ display: 'flex', alignItems: 'center', color: 'var(--vp-ink)', textDecoration: 'none', fontSize: 13, fontWeight: 400 }}
                            >
                              {(child as any).icon && React.createElement((child as any).icon, { size: 15, style: { marginRight: 10 } })}
                              {child.label}
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
              
              <div style={{ height: 1, backgroundColor: 'var(--vp-border)', margin: '12px 20px' }} />
              
              <button
                onClick={handleLogout}
                style={{ 
                  display: 'flex', alignItems: 'center', padding: '16px 20px', 
                  background: 'transparent', border: 'none', 
                  color: '#9C2B2E', fontWeight: 600, fontSize: 16, cursor: 'pointer' 
                }}
              >
                <LogOut size={22} style={{ marginRight: 16 }} />
                Cerrar sesión
              </button>
            </div>
            
          </div>
        </div>
      )}
      {petSelectorAction && (
        <PetSelectorModal
          pets={pets}
          actionLabel={
            petSelectorAction === 'pet-recipes'
              ? 'Home nutrition'
              : petSelectorAction === 'pet-docs'
              ? 'Recetas e informes'
              : 'Datos del paciente'
          }
          onSelect={handlePetSelected}
          onClose={() => setPetSelectorAction(null)}
        />
      )}
    </>
  )
}
