---
trigger: always_on
description: Mandatory usage of PfSelect instead of native HTML <select> in all Petfhans forms.
---

# PfSelect — Uso obligatorio en formularios Petfhans

Nunca usar `<select>` HTML nativo en ningún formulario del proyecto. Siempre usar
`<PfSelect>` de `@/components/shared/PfSelect`.

## Cuándo aplica

- Cualquier campo de selección en formularios del área owner, vet, auth, admin o shared.
- Tanto en Client Components (onChange controlado) como en Server Action forms (name + defaultValue).

## API

```tsx
import { PfSelect } from '@/components/shared/PfSelect'

// Controlado (Client Component)
<PfSelect
  value={form.species}
  onChange={v => setForm({ ...form, species: v })}
  options={[
    { value: 'dog', label: 'Perro' },
    { value: 'cat', label: 'Gato' },
  ]}
  placeholder="Selecciona una opción"
/>

// Dentro de <form action={serverAction}> (Server Component)
<PfSelect
  value=""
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
`PfSelect` usa tokens CSS (`--pf-coral`, `--pf-border-md`, etc.) para un aspecto consistente
con los `<input>` del sistema de diseño Petfhans: mismo borde, radius y tamaño de fuente;
dropdown flotante con sombra suave, ítem activo en coral y chevron animado.

## Mal

```tsx
<select className="pf-input" value={val} onChange={e => setVal(e.target.value)}>
  <option value="dog">Perro</option>
</select>
```

## Bien

```tsx
<PfSelect
  value={val}
  onChange={setVal}
  options={[{ value: 'dog', label: 'Perro' }]}
/>
```
