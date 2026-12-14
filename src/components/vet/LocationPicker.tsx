'use client'

import { useEffect, useRef, useState } from 'react'
import { Navigation, Loader2 } from 'lucide-react'

// Hook to load Leaflet dynamically on the client
function useLeaflet() {
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    let isMounted = true

    if ((window as any).L) {
      setLoaded(true)
      return
    }

    // Load Leaflet CSS
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link')
      link.id = 'leaflet-css'
      link.rel = 'stylesheet'
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      link.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='
      link.crossOrigin = ''
      document.head.appendChild(link)
    }

    // Load Leaflet JS
    if (!document.getElementById('leaflet-js')) {
      const script = document.createElement('script')
      script.id = 'leaflet-js'
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
      script.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
      script.crossOrigin = ''
      script.onload = () => {
        if (isMounted) setLoaded(true)
      }
      document.body.appendChild(script)
    } else {
      const interval = setInterval(() => {
        if ((window as any).L) {
          clearInterval(interval)
          if (isMounted) setLoaded(true)
        }
      }, 100)
      return () => {
        isMounted = false
        clearInterval(interval)
      }
    }

    return () => {
      isMounted = false
    }
  }, [])

  return loaded
}

export default function LocationPicker({
  initialLat,
  initialLng,
  inpClassName,
  inpStyle,
  onAddressChange,
}: {
  initialLat: string | number
  initialLng: string | number
  inpClassName?: string
  inpStyle?: React.CSSProperties
  onAddressChange?: (address: { country?: string; state?: string; city?: string }) => void
}) {
  const leafletLoaded = useLeaflet()
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const markerRef = useRef<any>(null)

  // Reverse Geocoding helper
  const updateAddressFromCoords = async (latitude: number, longitude: number) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10`)
      const data = await res.json()
      if (data && data.address) {
        const country = data.address.country || ''
        const state = data.address.state || data.address.province || ''
        const city = data.address.city || data.address.town || data.address.village || ''

        if (onAddressChange) {
          onAddressChange({ country, state, city })
        }

        const setReactInputValue = (input: HTMLInputElement, value: string) => {
          const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype,
            'value'
          )?.set
          if (nativeInputValueSetter) {
            nativeInputValueSetter.call(input, value)
          } else {
            input.value = value
          }
          input.dispatchEvent(new Event('input', { bubbles: true }))
          input.dispatchEvent(new Event('change', { bubbles: true }))
        }

        const countryInp = document.querySelector('input[name="country"]') as HTMLInputElement
        const stateInp = document.querySelector('input[name="state"]') as HTMLInputElement
        const cityInp = document.querySelector('input[name="city"]') as HTMLInputElement

        if (countryInp && country) setReactInputValue(countryInp, country)
        if (stateInp && state) setReactInputValue(stateInp, state)
        if (cityInp && city) setReactInputValue(cityInp, city)
      }
    } catch (e) {
      console.error('Error reverse geocoding:', e)
    }
  }

  // Use string or fallback coordinates (Madrid default: 40.416785, -3.70379)
  const [lat, setLat] = useState(initialLat ? initialLat.toString() : '40.416785')
  const [lng, setLng] = useState(initialLng ? initialLng.toString() : '-3.70379')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Synchronize state changes from parent components (props-to-state synchronization)
  useEffect(() => {
    if (initialLat !== undefined && initialLat !== null && initialLat !== '') {
      setLat(initialLat.toString())
    }
  }, [initialLat])

  useEffect(() => {
    if (initialLng !== undefined && initialLng !== null && initialLng !== '') {
      setLng(initialLng.toString())
    }
  }, [initialLng])

  // Initialize Map
  useEffect(() => {
    if (!leafletLoaded || !mapContainerRef.current || mapRef.current) return

    const L = (window as any).L
    if (!L) return

    const latVal = parseFloat(lat) || 40.416785
    const lngVal = parseFloat(lng) || -3.70379
    const zoomLevel = initialLat && initialLng ? 13 : 5

    // Create Leaflet Map
    const map = L.map(mapContainerRef.current).setView([latVal, lngVal], zoomLevel)
    mapRef.current = map

    // OpenStreetMap Tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    }).addTo(map)

    // Custom Dot Pulsing Icon (solving broken default Leaflet image URLs)
    const customIcon = L.divIcon({
      html: `
        <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 36px; height: 36px;">
          <div style="position: absolute; width: 100%; height: 100%; border-radius: 50%; background: rgba(59, 169, 156,0.3); animation: pulse-ring 1.8s infinite ease-in-out;"></div>
          <div style="position: relative; width: 14px; height: 14px; background: var(--vp-coral, #3ba99c); border: 2px solid #ffffff; border-radius: 50%; box-shadow: 0 2px 6px rgba(0,0,0,0.3);"></div>
        </div>
      `,
      className: 'custom-pulsing-marker',
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    })

    // Create Marker
    const marker = L.marker([latVal, lngVal], { icon: customIcon, draggable: true }).addTo(map)
    markerRef.current = marker

    // Update coordinates on drag end
    marker.on('dragend', () => {
      const pos = marker.getLatLng()
      setLat(pos.lat.toFixed(6))
      setLng(pos.lng.toFixed(6))
      updateAddressFromCoords(pos.lat, pos.lng)
    })

    // Update coordinates and marker position on map click
    map.on('click', (e: any) => {
      const { lat: clickLat, lng: clickLng } = e.latlng
      marker.setLatLng([clickLat, clickLng])
      setLat(clickLat.toFixed(6))
      setLng(clickLng.toFixed(6))
      updateAddressFromCoords(clickLat, clickLng)
    })

    // Attach a ResizeObserver to trigger invalidateSize automatically on container size changes
    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current) {
        try {
          mapRef.current.invalidateSize()
        } catch {}
      }
    })

    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current)
    }

    // Trigger map invalidations to redraw correctly in case container size changed
    setTimeout(() => {
      map.invalidateSize()
    }, 200)

    return () => {
      resizeObserver.disconnect()
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
        markerRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leafletLoaded])

  // Browser Geolocation Function (Moved up to avoid undefined references)
  const getGeo = () => {
    const tryIPLocation = async (messagePrefix: string) => {
      try {
        const res = await fetch('https://ipapi.co/json/')
        if (!res.ok) throw new Error('IP geolocation failed')
        const data = await res.json()
        if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          setLat(data.latitude.toFixed(6))
          setLng(data.longitude.toFixed(6))
          setLoading(false)
          if (mapRef.current) {
            mapRef.current.setView([data.latitude, data.longitude], 12)
          }
          updateAddressFromCoords(data.latitude, data.longitude)
          setError(`${messagePrefix} Centrado en tu ubicación aproximada vía internet (${data.city || 'IP'}).`)
          return true
        }
      } catch (err) {
        console.warn('[LocationPicker] Network IP location failed:', err)
      }
      return false
    }

    const handleFallback = async (message: string) => {
      const success = await tryIPLocation(message)
      if (!success) {
        setError(`${message} Por favor, ingresa los datos de ciudad/país o haz clic en el mapa.`)
        setLoading(false)
      }
    }

    setLoading(true)
    setError(null)

    if (!navigator.geolocation) {
      handleFallback('La geolocalización no está soportada por tu navegador.')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6))
        setLng(pos.coords.longitude.toFixed(6))
        setLoading(false)
        if (mapRef.current) {
          mapRef.current.setView([pos.coords.latitude, pos.coords.longitude], 14)
        }
        updateAddressFromCoords(pos.coords.latitude, pos.coords.longitude)
      },
      (err) => {
        console.error(err)
        handleFallback('Acceso a ubicación denegado.')
      },
      { enableHighAccuracy: true, timeout: 5000 }
    )
  }


  // Forward Geocoding helper (sync inputs to map)
  useEffect(() => {
    if (!leafletLoaded) return

    const countryInp = document.querySelector('input[name="country"]') as HTMLInputElement
    const stateInp = document.querySelector('input[name="state"]') as HTMLInputElement
    const cityInp = document.querySelector('input[name="city"]') as HTMLInputElement
    
    if (!countryInp && !stateInp && !cityInp) return

    let timeout: NodeJS.Timeout
    const handleInput = () => {
      clearTimeout(timeout)
      timeout = setTimeout(async () => {
        const query = [
          cityInp?.value,
          stateInp?.value,
          countryInp?.value
        ].filter(Boolean).join(', ')

        if (query.length > 2) {
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`)
            const data = await res.json()
            if (data && data.length > 0) {
              setLat(data[0].lat)
              setLng(data[0].lon)
            }
          } catch (e) {
            console.error('Error geocoding address:', e)
          }
        }
      }, 1000)
    }

    countryInp?.addEventListener('input', handleInput)
    stateInp?.addEventListener('input', handleInput)
    cityInp?.addEventListener('input', handleInput)

    return () => {
      countryInp?.removeEventListener('input', handleInput)
      stateInp?.removeEventListener('input', handleInput)
      cityInp?.removeEventListener('input', handleInput)
    }
  }, [leafletLoaded])

  // Sync state changes with the map/marker (like from geolocation update)
  useEffect(() => {
    if (!leafletLoaded || !mapRef.current || !markerRef.current) return
    const latVal = parseFloat(lat)
    const lngVal = parseFloat(lng)
    if (!isNaN(latVal) && !isNaN(lngVal)) {
      const currentPos = markerRef.current.getLatLng()
      if (currentPos.lat !== latVal || currentPos.lng !== lngVal) {
        markerRef.current.setLatLng([latVal, lngVal])
        mapRef.current.setView([latVal, lngVal], mapRef.current.getZoom())
      }
    }
  }, [lat, lng, leafletLoaded])


  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* CSS Keyframes for marker pulsing ring */}
      <style>{`
        @keyframes pulse-ring {
          0% { transform: scale(0.5); opacity: 1; }
          80%, 100% { transform: scale(1.4); opacity: 0; }
        }
        .spinner-icon {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      {/* Map Container */}
      <div style={{ position: 'relative' }}>
        <div ref={mapContainerRef} style={{
          width: '100%',
          height: '240px',
          borderRadius: '14px',
          border: '1.5px solid var(--vp-border)',
          background: '#f3f4f6',
          boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
          overflow: 'hidden',
          zIndex: 1
        }} />

        {!leafletLoaded && (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 10, background: '#f9fafb',
            borderRadius: '14px', border: '1.5px solid var(--vp-border)', zIndex: 2
          }}>
            <Loader2 size={24} className="spinner-icon" color="var(--vp-coral)" />
            <span style={{ fontSize: 12, color: 'var(--vp-muted)', fontWeight: 500 }}>Cargando mapa...</span>
          </div>
        )}
      </div>

      <p style={{ color: 'var(--vp-muted)', margin: 0, fontSize: 12, lineHeight: 1.4 }}>
        💡 Haz clic en el mapa para ubicar tu clínica/hogar de emergencias o arrastra el marcador rojo al punto exacto.
      </p>

      {/* Lat/Lng Fields */}
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--vp-muted)' }}>Latitud</label>
          <input
            name="latitude"
            value={lat}
            readOnly
            className={inpClassName}
            style={{ ...inpStyle, backgroundColor: '#f9fafb', color: '#6b7280', cursor: 'default' }}
          />
        </div>
        <div style={{ flex: 1 }}>
          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--vp-muted)' }}>Longitud</label>
          <input
            name="longitude"
            value={lng}
            readOnly
            className={inpClassName}
            style={{ ...inpStyle, backgroundColor: '#f9fafb', color: '#6b7280', cursor: 'default' }}
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div>
        <button
          type="button"
          onClick={getGeo}
          disabled={loading}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: 'transparent',
            border: '1.5px solid var(--vp-border)',
            color: 'var(--vp-ink)',
            borderRadius: 10,
            padding: '8px 12px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'background 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#f9fafb')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          <Navigation size={13} style={{ transform: 'rotate(45deg)', color: 'var(--vp-coral)' }} />
          {loading ? 'Obteniendo...' : 'Centrar en mi ubicación actual (GPS)'}
        </button>
        {error && (
          <p style={{ color: '#dc2626', fontSize: 11, marginTop: 6, fontWeight: 500 }}>
            ⚠️ {error}
          </p>
        )}
      </div>
    </div>
  )
}
