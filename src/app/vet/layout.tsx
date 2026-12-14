import { VideoCallProvider } from '@/contexts/VideoCallContext'
import FloatingVideoOverlay from '@/components/video/FloatingVideoOverlay'
import ClinicBranding from '@/components/shared/ClinicBranding'

export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
}

export default function VetRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClinicBranding>
      <VideoCallProvider>
        {children}
        <FloatingVideoOverlay />
      </VideoCallProvider>
    </ClinicBranding>
  )
}
