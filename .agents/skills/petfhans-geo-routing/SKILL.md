---
name: petfhans-geo-routing
description: >-
  Governs geospatial calculations, PostGIS EWKB geometry handling, vet privacy
  coordinate obfuscation (~1.1km grid), OSRM routing resilience, and Leaflet
  live tracking map lifecycle. Use when touching geo utilities, directory maps,
  or tracking components.
license: MIT
---

# Petfhans Geospatial & Routing Architecture

This skill governs all location processing, PostGIS parsing, routing resilience, and map components in Petfhans Platform.

## 1. PostGIS EWKB & Coordinate Range Integrity

All coordinate extractions from PostGIS (e.g. `src/lib/geo.ts`) must enforce strict mathematical boundary checks:

```ts
// Valid Coordinate Bounds:
// Latitude:  [-90.0, 90.0]
// Longitude: [-180.0, 180.0]

export function extractCoords(raw: unknown): { lat: number; lng: number } | null {
  // Must return null if undefined, null, or out of range
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null
  }
  return { lat, lng }
}
```

### Invariants:
- Never allow `(0, 0)` (Null Island) to be broadcast as a valid vet or owner location.
- In `useVetTracking.ts`: Cleanup hooks must never broadcast `(0, 0)` coordinates if GPS location was never acquired.

---

## 2. Directory Privacy Protection (~1.1 km Grid Obfuscation)

Veterinarian home or exact clinic coordinates must NOT be leaked with pinpoint precision in public directory searches:

1. **RPC Proximity Matching**: In Supabase RPCs, proximity is calculated on real coordinates, but returned positions are rounded.
2. **Fallback Query Path** (`/api/directorio/vets/route.ts`):
   When falling back to direct table queries, coordinates must be obfuscated:
   ```ts
   const publicLat = Math.round(exactLat * 100) / 100 // ~1.1 km grid
   const publicLng = Math.round(exactLng * 100) / 100
   ```

---

## 3. OSRM Routing Resilience & Fallbacks

When calling OSRM (`src/lib/maps/routing.ts`):

1. **Timeout Leaks Prevention**: Always call `clearTimeout` when an HTTP error or aborted response occurs to prevent memory leaks in Node.js / edge runtimes.
2. **Polyline Payload Validation**: Defensively validate that the returned polyline GeoJSON array is well-formed before passing it to Leaflet polylines.
3. **Haversine Fallback**: If OSRM is unreachable or times out (8000ms), smoothly fall back to Haversine straight-line distance and estimated travel time without crashing the UI.

---

## 4. Leaflet & Mobile Tracking Map Standards

For interactive maps (`InteractiveVetSection.tsx`, `LiveTrackingMap.tsx`, `LocationPicker.tsx`):

1. **Container Resizing**:
   Implement a `ResizeObserver` on the map container that invokes `map.invalidateSize()` whenever container dimensions change (e.g. when opening drawers or expanding to full-screen modal).
2. **Modal z-index & Floating Controls**:
   When `isMapExpanded === true`, use fixed 100vh modal wrapper (`position: fixed; inset: 0; z-index: 250;`) with dedicated floating close button.
   GPS button bottom offset must adjust dynamically (`bottom: isMapExpanded ? 32 : 16`) to avoid collision with mobile bottom nav bars.
3. **Gray Tile Flash Prevention**:
   Ensure `.leaflet-container { background-color: #f8fafc !important; }` is respected in CSS.
4. **GPS Jitter Filter**:
   In `LiveTrackingMap.tsx`, ignore marker interpolations for movements below 20 meters (<20m ignore threshold).

---

## 5. Testing & Verification

Always verify geospatial changes against the dedicated test suite:
```bash
npx vitest run src/lib/geo.test.ts
```
