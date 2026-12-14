import React from 'react'
import { renderToString } from 'react-dom/server'
import { PawPrint, Building, Hospital, HeartPulse } from 'lucide-react'
import type { Veterinarian, ExternalPlace, ServiceWithLocation } from '../types'

export function createVetMarker(
  L: any,
  vet: Veterinarian,
  onSelectVet: (vet: Veterinarian) => void
) {
  const isLive = vet.is_live ?? false

  const iconElement = isLive
    ? React.createElement(
        'div',
        { style: { position: 'relative' } },
        React.createElement('div', { className: 'live-marker-pulse' }),
        React.createElement(
          'div',
          {
            style: {
              position: 'relative',
              width: '36px',
              height: '36px',
              background: '#10b981',
              border: '2px solid white',
              borderRadius: '50%',
              boxShadow: '0 3px 10px rgba(0,0,0,0.22)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              cursor: 'pointer',
              overflow: 'hidden',
            },
          },
          vet.avatar_url
            ? React.createElement('img', {
                src: vet.avatar_url,
                alt: vet.full_name,
                style: { width: '100%', height: '100%', objectFit: 'cover' },
              })
            : React.createElement(PawPrint, { size: 18 })
        )
      )
    : React.createElement(
        'div',
        {
          style: {
            width: '36px',
            height: '36px',
            background: 'var(--vp-coral)',
            border: '2px solid white',
            borderRadius: '50%',
            boxShadow: '0 3px 10px rgba(0,0,0,0.22)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            cursor: 'pointer',
            overflow: 'hidden',
          },
        },
        vet.avatar_url
          ? React.createElement('img', {
              src: vet.avatar_url,
              alt: vet.full_name,
              style: { width: '100%', height: '100%', objectFit: 'cover' },
            })
          : React.createElement(Building, { size: 18 })
      )

  const vetIcon = L.divIcon({
    html: renderToString(iconElement),
    className: `vet-marker-${vet.id}`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  })

  const marker = L.marker([Number(vet.lat), Number(vet.lng)], {
    icon: vetIcon,
    zIndexOffset: 1000,
  })

  const ratingText =
    vet.rating.count > 0
      ? `<span style="color:#f59e0b;font-weight:bold;">★ ${vet.rating.average.toFixed(1).replace('.', ',')}</span>`
      : `<span style="color:var(--vp-muted);font-style:italic;">Sin valoraciones</span>`

  const badge = isLive
    ? `<span style="font-size:10px;font-weight:800;text-transform:uppercase;background:#e6f4ea;color:#137333;padding:2px 8px;border-radius:99px;display:inline-block;margin-bottom:6px;">En Servicio / A Domicilio</span>`
    : `<span style="font-size:10px;font-weight:800;text-transform:uppercase;background:#fff3f3;color:var(--vp-coral-dark);padding:2px 8px;border-radius:99px;display:inline-block;margin-bottom:6px;">Consultorio / Punto Fijo</span>`

  marker.bindPopup(
    `
    <div style="font-family:var(--vp-font-body);padding:4px;text-align:center;max-width:200px;">
      ${badge}
      <strong style="color:var(--vp-ink);display:block;font-size:13px;margin-bottom:2px;">${vet.full_name}</strong>
      <span style="color:var(--vp-muted);font-size:11px;display:block;margin-bottom:4px;">${vet.clinics}</span>
      <div style="display:flex;align-items:center;justify-content:center;gap:4px;font-size:11px;">${ratingText}</div>
    </div>
  `,
    { closeButton: false }
  )

  marker.on('click', () => onSelectVet(vet))
  marker.on('mouseover', () => {
    marker.openPopup()
  })
  marker.on('mouseout', () => {
    marker.closePopup()
  })

  return marker
}

export function createExternalPlaceMarker(L: any, place: ExternalPlace) {
  const iconElement = React.createElement(
    'div',
    {
      style: {
        width: '32px',
        height: '32px',
        background: '#64748b',
        border: '2px solid white',
        borderRadius: '8px',
        boxShadow: '0 3px 8px rgba(0,0,0,0.2)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        cursor: 'pointer',
      },
    },
    React.createElement(Hospital, { size: 16 })
  )

  const placeIcon = L.divIcon({
    html: renderToString(iconElement),
    className: `external-marker-${place.id}`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  })

  const marker = L.marker([Number(place.coordinate.lat), Number(place.coordinate.lng)], {
    icon: placeIcon,
    zIndexOffset: 0,
  })

  marker.bindPopup(
    `
    <div style="font-family:var(--vp-font-body);padding:4px;text-align:left;max-width:220px;">
      <span style="font-size:9px;font-weight:800;text-transform:uppercase;background:#f1f5f9;color:#475569;padding:2px 6px;border-radius:4px;display:inline-block;margin-bottom:6px;">Centro Externo (OSM)</span>
      <strong style="color:var(--vp-ink);display:block;font-size:12px;margin-bottom:2px;">${place.name}</strong>
      <span style="color:var(--vp-muted);font-size:10.5px;display:block;margin-bottom:6px;line-height:1.3;">${place.address}</span>
      <div style="font-size:9px;color:#64748b;border-top:0.5px solid #e2e8f0;padding-top:4px;font-style:italic;">Centro externo no afiliado a la app</div>
    </div>
  `,
    { closeButton: false }
  )

  marker.on('mouseover', () => {
    marker.openPopup()
  })
  marker.on('mouseout', () => {
    marker.closePopup()
  })

  return marker
}

export function createServiceMarker(L: any, srv: ServiceWithLocation) {
  const iconElement = React.createElement(
    'div',
    {
      style: {
        width: '32px',
        height: '32px',
        background: '#8b5cf6',
        border: '2px solid white',
        borderRadius: '50%',
        boxShadow: '0 3px 8px rgba(0,0,0,0.2)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        cursor: 'pointer',
      },
    },
    React.createElement(HeartPulse, { size: 16 })
  )

  const serviceIcon = L.divIcon({
    html: renderToString(iconElement),
    className: `service-marker-${srv.id}`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  })

  const marker = L.marker([Number(srv.location.lat), Number(srv.location.lng)], {
    icon: serviceIcon,
    zIndexOffset: 2000,
  })

  marker.bindPopup(
    `
    <div style="font-family:var(--vp-font-body);padding:4px;text-align:left;max-width:220px;">
      <span style="font-size:9px;font-weight:800;text-transform:uppercase;background:#f5f3ff;color:#7c3aed;padding:2px 6px;border-radius:4px;display:inline-block;margin-bottom:6px;">Servicio Clínico Fijo</span>
      <strong style="color:var(--vp-ink);display:block;font-size:13px;margin-bottom:2px;">${srv.name}</strong>
      <span style="font-size:11px;color:#7c3aed;font-weight:700;display:block;margin-bottom:4px;">$${Number(srv.price).toLocaleString('es-CL')} · ${srv.duration_minutes} min</span>
      <span style="color:var(--vp-muted);font-size:11px;display:block;margin-bottom:2px;">Por: <strong>${srv.vet_name}</strong></span>
      <span style="color:var(--vp-muted);font-size:10px;display:block;margin-bottom:8px;line-height:1.3;">📍 ${srv.location.address || 'Dirección no disponible'}</span>
      <a href="/directorio/vets/${srv.vet_id}" style="width:100%;padding:6px;border-radius:8px;background:#7c3aed;color:white;border:none;font-size:11px;font-weight:bold;cursor:pointer;text-align:center;display:block;text-decoration:none;box-sizing:border-box;">
        Ver Veterinario y Agendar
      </a>
    </div>
  `,
    { closeButton: false }
  )

  marker.on('mouseover', () => {
    marker.openPopup()
  })

  return marker
}
