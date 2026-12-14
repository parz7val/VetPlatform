type Size = 'sm' | 'md' | 'lg'

export default function VetPlatformLogo({
  size = 'md',
  align = 'center',
}: {
  size?: Size
  showTagline?: boolean
  align?: 'center' | 'left'
}) {
  // Para tamaño grande (como en las pantallas de Auth), usamos el logo circular
  if (size === 'lg') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'center' }}>
        <img
          src="/logo-vp.png"
          alt="VetPlatform"
          style={{
            height: '110px',
            width: '110px',
            borderRadius: '50%',
            objectFit: 'cover',
          }}
        />
      </div>
    )
  }

  // Para tamaños sm y md (menús, barras de navegación), usamos el logo horizontal pequeño
  const height = size === 'sm' ? '22px' : '30px'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'center' }}>
      <img
        src="/logo-vp-horizontal.svg"
        alt="VetPlatform"
        style={{
          height: height,
          width: 'auto',
          objectFit: 'contain',
        }}
      />
    </div>
  )
}
