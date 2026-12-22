---
trigger: always_on
description: Mandatory usage of VpSelect instead of native HTML <select> in all VetPlatform forms.
---

# VpSelect — Uso obligatorio en formularios VetPlatform

Nunca usar `<select>` HTML nativo en ningún formulario del proyecto. Siempre usar
`<VpSelect>` de `@/components/shared/VpSelect`.

## Cuándo aplica

- Cualquier campo de selección en formularios del área owner, vet, auth, admin o shared.
- Tanto en Client Components (onChange controlado) como en Server Action forms (name + defaultValue).

## API

```tsx
import { VpSelect } from '@/components/shared/VpSelect'

// Controlado (Client Component)
<VpSelect
  value={form.species}
  onChange={v => setForm({ ...form, species: v })}
  options={[
    { value: 'dog', label: 'Perro' },
    { value: 'cat', label: 'Gato' },
  ]}
  placeholder="Selecciona una opción"
/>

// Dentro de <form action={serverAction}> (Server Component)
<VpSelect
  name="gender"
  defaultValue={profile?.gender ?? ''}
  placeholder="Selecciona una opción"
  options={[
    { value: 'male', label: 'Masculino / Hombre' },
    { value: 'female', label: 'Femenino / Mujer' },
    { value: 'other', label: 'Otro / Prefiero no decirlo' },
  ]}
  required
/>
```

## Por qué

El `<select>` nativo no permite estilizar el dropdown — siempre muestra el panel del OS.
`VpSelect` usa tokens CSS (`--vp-brand`, `--vp-border-md`, etc.) para un aspecto consistente
con los `<input>` del sistema de diseño VetPlatform: mismo borde, radius y tamaño de fuente;
dropdown flotante con sombra suave, ítem activo con marca y chevron animado.

## Mal

```tsx
<select className="vp-input" value={val} onChange={e => setVal(e.target.value)}>
  <option value="dog">Perro</option>
</select>
```

## Bien

```tsx
<VpSelect
  value={val}
  onChange={setVal}
  options={[{ value: 'dog', label: 'Perro' }]}
/>
```
