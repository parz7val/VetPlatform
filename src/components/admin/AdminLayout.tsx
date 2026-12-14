'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'
import { logoutAction } from '@/app/actions/auth'
import { BarChart2, User, Menu, X, LifeBuoy, ShoppingBag, Sparkles, Video, BookOpen, Users, Layers, Utensils, Lightbulb, Activity, Cpu } from 'lucide-react'

interface NavItem {
  href: string
  Icon: any
  label: string
  exact?: boolean
  tag?: string
  tagColor?: string
  tagBg?: string
}

interface NavSection {
  title: string
  badge?: string
  items: NavItem[]
}

const navSections: NavSection[] = [
  {
    title: 'Sistema & Cuentas',
    items: [
      { href: '/admin', Icon: BarChart2, label: 'Dashboard', exact: true },
      { href: '/admin/users', Icon: Users, label: 'Usuarios & Cuotas' },
      { href: '/admin/plans', Icon: Layers, label: 'Planes & Permisos' },
      { href: '/admin/ai-governance', Icon: Cpu, label: 'Gobernanza IA' },
    ],
  },
  {
    title: 'App Móvil (APK Tutores)',
    badge: 'MÓVIL',
    items: [
      { href: '/admin/nutrition', Icon: Utensils, label: 'Home Nutrition', tag: 'APK', tagColor: '#FC6361', tagBg: '#F3DFDC' },
      { href: '/admin/health-tips', Icon: Lightbulb, label: 'Tips de Salud', tag: 'APK', tagColor: '#FC6361', tagBg: '#F3DFDC' },
      { href: '/admin/store', Icon: ShoppingBag, label: 'Tienda & Market', tag: 'APK', tagColor: '#FC6361', tagBg: '#F3DFDC' },
    ],
  },
  {
    title: 'Plataforma Web (Clínicas)',
    badge: 'WEB',
    items: [
      { href: '/admin/radar', Icon: Activity, label: 'Radar Clínico', tag: 'WEB', tagColor: '#1D9E75', tagBg: '#E8F8F3' },
      { href: '/admin/video', Icon: Video, label: 'Videoconsultas', tag: 'WEB', tagColor: '#1D9E75', tagBg: '#E8F8F3' },
      { href: '/admin/knowledge', Icon: BookOpen, label: 'Vademécum Clínico', tag: 'WEB', tagColor: '#1D9E75', tagBg: '#E8F8F3' },
    ],
  },
  {
    title: 'Soporte & Asistencia',
    items: [
      { href: '/admin/agent', Icon: Sparkles, label: 'Agente IA' },
      { href: '/admin/support', Icon: LifeBuoy, label: 'Soporte' },
      { href: '/admin/profile', Icon: User, label: 'Perfil' },
    ],
  },
]

function NavLinks({ path, onClick }: { path: string; onClick?: () => void }) {
  const isActive = (item: NavItem) =>
    item.exact ? path === item.href : path.startsWith(item.href)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {navSections.map((section, sIdx) => (
        <div key={section.title} style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <div
            style={{
              padding: sIdx > 0 ? '10px 10px 4px 10px' : '4px 10px 4px 10px',
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--vp-muted)',
              fontFamily: 'var(--vp-font-body)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: sIdx > 0 ? '0.5px solid var(--vp-border)' : 'none',
            }}
          >
            <span>{section.title}</span>
            {section.badge && (
              <span
                style={{
                  fontSize: 8.5,
                  fontWeight: 800,
                  padding: '1px 5px',
                  borderRadius: 4,
                  background: section.badge === 'MÓVIL' ? '#F3DFDC' : '#E8F8F3',
                  color: section.badge === 'MÓVIL' ? '#FC6361' : '#1D9E75',
                  letterSpacing: '0.04em',
                }}
              >
                {section.badge}
              </span>
            )}
          </div>

          {section.items.map(item => {
            const active = isActive(item)
            const color = active ? 'var(--vp-coral)' : 'var(--vp-ink)'
            const bg = active ? 'var(--vp-coral-soft)' : 'transparent'
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClick}
                data-active={active ? 'true' : 'false'}
                className="vp-admin-nav-item"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  padding: '7px 10px',
                  borderRadius: 8,
                  fontFamily: 'var(--vp-font-body)',
                  fontSize: 12.5,
                  fontWeight: active ? 600 : 400,
                  textDecoration: 'none',
                  transition: 'background 0.15s',
                  background: bg,
                  color,
                }}
              >
                <item.Icon size={16} strokeWidth={active ? 2.2 : 1.8} style={{ flexShrink: 0 }} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.label}
                </span>
                {item.tag && (
                  <span
                    style={{
                      fontSize: 8.5,
                      fontWeight: 800,
                      padding: '1px 5px',
                      borderRadius: 4,
                      background: item.tagBg,
                      color: item.tagColor,
                      letterSpacing: '0.04em',
                      flexShrink: 0,
                    }}
                  >
                    {item.tag}
                  </span>
                )}
              </Link>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function UserFooter({ userName, onLogout, onClick }: { userName: string; onLogout: () => void; onClick?: () => void }) {
  return (
    <div style={{ borderTop: '0.5px solid var(--vp-border)', padding: '14px 16px' }}>
      <Link href="/admin/profile" onClick={onClick}
        style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', marginBottom: 8 }}>
        <div style={{
          width: 28, height: 28, borderRadius: '50%',
          background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 700, flexShrink: 0,
        }}>
          {userName?.[0] ?? 'A'}
        </div>
        <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 13, color: 'var(--vp-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>
          {userName}
        </span>
      </Link>
      <button onClick={() => { onClick?.(); onLogout() }} style={{
        width: '100%', fontSize: 12, padding: '6px 8px', borderRadius: 8,
        border: '0.5px solid var(--vp-border)', color: 'var(--vp-muted)',
        background: 'transparent', cursor: 'pointer', textAlign: 'left',
        fontFamily: 'var(--vp-font-body)',
      }}>
        Cerrar sesión
      </button>
    </div>
  )
}

export default function AdminLayout({
  children,
  userName,
}: {
  children: React.ReactNode
  userName: string
}) {
  const path = usePathname()
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => { setDrawerOpen(false) }, [path])

  const logout = async () => {
    await logoutAction()
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: 'var(--vp-bg)' }}>

      {/* ── Desktop sidebar ── */}
      <aside className="vp-adm-sidebar">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '18px 16px', borderBottom: '0.5px solid var(--vp-border)' }}>
          <img src="/logo-vp.png" width={32} height={32} alt="VetPlatform" style={{ borderRadius: '50%', flexShrink: 0, objectFit: 'cover' }} />
          <div style={{ lineHeight: 1.2, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--vp-font-display)', fontWeight: 700, fontSize: 13, color: 'var(--vp-ink)' }}>VetPlatform</div>
            <div style={{ fontFamily: 'var(--vp-font-body)', fontSize: 11, color: 'var(--vp-muted)' }}>Super Admin</div>
          </div>
        </div>
        <nav style={{ flex: 1, padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto' }}>
          <NavLinks path={path} />
        </nav>
        <UserFooter userName={userName} onLogout={logout} />
      </aside>

      {/* ── Mobile top header ── */}
      <header className="vp-adm-mob-hdr">
        <div className="vp-adm-mob-hdr-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src="/logo-vp.png" width={28} height={28} alt="" style={{ borderRadius: '50%', objectFit: 'cover' }} />
            <span style={{ fontFamily: 'var(--vp-font-display)', fontWeight: 700, fontSize: 15, color: 'var(--vp-ink)' }}>Admin</span>
          </div>
          <button
            className="vp-adm-menu-btn"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menú">
            <Menu size={22} strokeWidth={2} style={{ color: 'var(--vp-ink)' }} />
          </button>
        </div>
      </header>

      {/* ── Mobile drawer overlay ── */}
      {drawerOpen && (
        <div className="vp-adm-overlay" onClick={() => setDrawerOpen(false)} />
      )}

      {/* ── Mobile drawer ── */}
      <div className={`vp-adm-drawer${drawerOpen ? ' open' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderBottom: '0.5px solid var(--vp-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src="/logo-vp.png" width={28} height={28} alt="" style={{ borderRadius: '50%', objectFit: 'cover' }} />
            <span style={{ fontFamily: 'var(--vp-font-display)', fontWeight: 700, fontSize: 14, color: 'var(--vp-ink)' }}>VetPlatform Admin</span>
          </div>
          <button onClick={() => setDrawerOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--vp-ink)', padding: 4 }}>
            <X size={20} strokeWidth={2} />
          </button>
        </div>
        <nav style={{ flex: 1, padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto' }}>
          <NavLinks path={path} onClick={() => setDrawerOpen(false)} />
        </nav>
        <UserFooter userName={userName} onLogout={logout} onClick={() => setDrawerOpen(false)} />
      </div>

      {/* ── Main content ── */}
      <main className="vp-adm-main">
        {children}
      </main>

      <style>{`
        /* ── Sidebar (desktop) ── */
        .vp-adm-sidebar {
          width: 235px; background: var(--vp-white);
          border-right: 0.5px solid var(--vp-border);
          display: flex; flex-direction: column;
          height: 100vh; position: fixed; top: 0; left: 0; z-index: 10;
        }

        /* ── Main content area ── */
        .vp-adm-main { flex: 1; margin-left: 235px; }

        /* ── Mobile elements hidden on desktop ── */
        .vp-adm-mob-hdr, .vp-adm-overlay, .vp-adm-drawer { display: none; }

        /* ── Page padding utility ── */
        .adm-pg { padding: 32px; }

        /* ── Clinic row in lists ── */
        .adm-clinic-row {
          padding: 16px 24px; display: flex; align-items: center;
          justify-content: space-between; transition: background 0.15s;
        }
        .adm-clinic-row:hover { background: #f9f9f9; }
        .adm-clinic-row-right { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }

        /* ── Nav hover ── */
        .vp-admin-nav-item[data-active="false"]:hover { background: var(--vp-surface) !important; }

        /* ── Mobile breakpoint ── */
        @media (max-width: 767px) {
          .vp-adm-sidebar { display: none !important; }
          .vp-adm-main { margin-left: 0; padding-top: calc(48px + env(safe-area-inset-top)); }

          /* Mobile top bar */
          .vp-adm-mob-hdr {
            display: block; position: fixed; top: 0; left: 0; right: 0; z-index: 40;
            background: #fff; border-bottom: 0.5px solid var(--vp-border);
            padding-top: env(safe-area-inset-top);
          }
          .vp-adm-mob-hdr-inner {
            height: 48px; padding: 0 16px;
            display: flex; align-items: center; justify-content: space-between;
          }
          .vp-adm-menu-btn {
            display: flex; align-items: center; justify-content: center;
            width: 40px; height: 40px; border-radius: 10px;
            border: none; background: transparent; cursor: pointer;
          }

          /* Overlay */
          .vp-adm-overlay {
            display: block; position: fixed; inset: 0;
            background: rgba(0,0,0,0.4); z-index: 45;
          }

          /* Drawer */
          .vp-adm-drawer {
            display: flex; flex-direction: column;
            position: fixed; top: 0; left: 0; bottom: 0; width: 260px;
            background: #fff; z-index: 50;
            transform: translateX(-100%); transition: transform 0.25s ease;
            box-shadow: 4px 0 20px rgba(0,0,0,0.12);
          }
          .vp-adm-drawer.open { transform: translateX(0); }

          /* Page padding */
          .adm-pg { padding: 16px 16px 32px; }

          /* Clinic rows */
          .adm-clinic-row { flex-direction: column; align-items: flex-start; gap: 10px; padding: 14px 16px; }
          .adm-clinic-row-right { justify-content: flex-start; }
        }
      `}</style>
    </div>
  )
}
