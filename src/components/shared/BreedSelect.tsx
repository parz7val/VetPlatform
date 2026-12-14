'use client'

import React, { useMemo } from 'react'
import { VpSelect, type VpSelectProps } from '@/components/shared/VpSelect'
import { getBreedSelectOptions, getAllBreedsGrouped } from '@/lib/breeds'

export interface BreedSelectProps
  extends Omit<VpSelectProps, 'options' | 'value' | 'onChange'> {
  species?: string | null
  value?: string | null
  onChange: (value: string) => void
  /** Si es true, reinicia la raza al cambiar de especie */
  resetOnSpeciesChange?: boolean
}

export default function BreedSelect({
  species,
  value,
  onChange,
  placeholder = 'Selecciona o busca la raza…',
  variant = 'outline',
  size = 'md',
  disabled = false,
  className,
  error,
  helperText,
  searchPlaceholder = 'Escribe para buscar raza…',
  ...rest
}: BreedSelectProps) {
  const options = useMemo(() => {
    if (species) {
      return getBreedSelectOptions(species, value)
    }
    return getAllBreedsGrouped(value)
  }, [species, value])

  const dynamicPlaceholder = useMemo(() => {
    if (!species) return 'Buscar raza de cualquier especie…'
    return placeholder
  }, [species, placeholder])

  return (
    <VpSelect
      value={value ?? ''}
      onChange={onChange}
      options={options}
      placeholder={dynamicPlaceholder}
      variant={variant}
      size={size}
      disabled={disabled}
      className={className}
      searchable
      searchPlaceholder={searchPlaceholder}
      clearable
      error={error}
      helperText={helperText}
      emptyText="No se encontró la raza buscada"
      {...rest}
    />
  )
}

