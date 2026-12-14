import React from 'react'
import { Dog, Cat, Bird, Rabbit, PawPrint } from 'lucide-react'

export default function PetSpeciesSVG({
  species,
  className,
  style,
  size = 24,
}: {
  species: string
  className?: string
  style?: React.CSSProperties
  size?: number
}) {
  const s = species?.toLowerCase()
  const iconProps = {
    className,
    style: { color: 'var(--vp-coral)', ...style },
    size,
    strokeWidth: 1.8,
  }

  if (s === 'dog') return <Dog {...iconProps} />
  if (s === 'cat') return <Cat {...iconProps} />
  if (s === 'bird') return <Bird {...iconProps} />
  if (s === 'rabbit') return <Rabbit {...iconProps} />

  // default / other
  return <PawPrint {...iconProps} />
}
