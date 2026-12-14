import Link from 'next/link'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'
import { Stethoscope, UserCircle } from 'lucide-react'

export const metadata = {
  title: 'Elige tu Rol',
  description: 'Selecciona cómo deseas unirte a VetPlatform: como tutor de mascotas para cuidar de tus compañeros o como profesional veterinario para gestionar tu consulta clínica.',
  alternates: {
    canonical: '/auth/choose-role',
  },
  openGraph: {
    title: 'Elige tu Rol · VetPlatform',
    description: 'Únete a VetPlatform: selecciona tu perfil como tutor de mascotas o como médico veterinario.',
    url: 'https://example.com/auth/choose-role',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Elige tu Rol · VetPlatform',
      },
    ],
  },
}

export default function ChooseRolePage() {
  return (
    <main className="vp-login-page">
      <div className="vp-login-card">
        
        <div className="vp-login-brand">
          <VetPlatformLogo size="lg" showTagline />
        </div>

        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <h1 style={{ fontFamily: 'var(--vp-font-display)', fontSize: '20px', fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 6px' }}>
            Únete a VetPlatform
          </h1>
          <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: '14px', color: 'var(--vp-muted)', margin: 0 }}>
            ¿Qué tipo de cuenta deseas crear?
          </p>
        </div>

        <div className="vp-role-options">
          
          <Link href="/auth/register" className="vp-role-card">
            <div className="vp-role-icon">
              <UserCircle size={24} strokeWidth={2} />
            </div>
            <div className="vp-role-content">
              <h2 className="vp-role-title">Tutor de Mascotas</h2>
              <p className="vp-role-desc">Administra el historial, citas y vacunas de tus peludos.</p>
            </div>
          </Link>

          <Link href="/auth/register-vet" className="vp-role-card">
            <div className="vp-role-icon vp-role-icon-vet">
              <Stethoscope size={24} strokeWidth={2} />
            </div>
            <div className="vp-role-content">
              <h2 className="vp-role-title">Veterinario</h2>
              <p className="vp-role-desc">Gestiona tus consultas, recetas y pacientes de forma profesional.</p>
            </div>
          </Link>

        </div>

        <div className="vp-login-footer" style={{ marginTop: '32px' }}>
          <p>
            ¿Ya tienes una cuenta?{' '}
            <Link href="/auth/login">Iniciar sesión</Link>
          </p>
        </div>

      </div>

      <style>{`
        .vp-login-page {
          min-height: 100svh;
          display: flex; align-items: center; justify-content: center;
          padding: max(1rem, env(safe-area-inset-top)) 1rem max(1rem, env(safe-area-inset-bottom));
          background: var(--vp-bg);
        }
        .vp-login-card {
          width: 100%; max-width: 420px;
          background: var(--vp-white);
          border-radius: 20px;
          border: 0.5px solid var(--vp-border);
          box-shadow: var(--vp-shadow-sm);
          padding: 32px 28px;
        }
        .vp-login-brand { text-align: center; margin-bottom: 28px; }

        .vp-role-options {
          display: flex; flex-direction: column; gap: 12px;
        }
        
        .vp-role-card {
          display: flex; align-items: center; gap: 16px;
          padding: 16px;
          background: var(--vp-surface);
          border: 1px solid var(--vp-border-md);
          border-radius: 14px;
          text-decoration: none;
          transition: all 0.2s ease;
        }
        
        .vp-role-card:hover {
          border-color: var(--vp-coral);
          box-shadow: var(--vp-shadow-card-hover);
          transform: translateY(-1px);
        }

        .vp-role-icon {
          width: 48px; height: 48px; border-radius: 12px;
          background: var(--vp-coral-soft); color: var(--vp-coral);
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }

        .vp-role-icon-vet {
          background: var(--vp-surface);
          color: var(--vp-ink);
          border: 1px solid var(--vp-border);
        }

        .vp-role-card:hover .vp-role-icon-vet {
          color: var(--vp-coral);
          border-color: var(--vp-coral-soft);
        }

        .vp-role-content {
          flex: 1;
        }
        
        .vp-role-title {
          font-family: var(--vp-font-body);
          font-size: 15px; font-weight: 600; color: var(--vp-ink);
          margin: 0 0 4px 0;
        }
        
        .vp-role-desc {
          font-family: var(--vp-font-body);
          font-size: 13px; color: var(--vp-muted);
          margin: 0; line-height: 1.4;
        }

        .vp-login-footer {
          display: flex; flex-direction: column; gap: 6px;
          text-align: center;
        }
        .vp-login-footer p {
          margin: 0;
          font-family: var(--vp-font-body);
          font-size: 13px; color: var(--vp-muted);
        }
        .vp-login-footer a {
          color: var(--vp-coral); font-weight: 600; text-decoration: none;
        }
        .vp-login-footer a:hover { text-decoration: underline; }
      `}</style>
    </main>
  )
}
