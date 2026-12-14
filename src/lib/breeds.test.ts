import { describe, it, expect } from 'vitest'
import {
  BREEDS_BY_SPECIES,
  getBreedsForSpecies,
  getBreedSelectOptions,
  getAllBreedsGrouped,
} from './breeds'

describe('breeds module', () => {
  it('has comprehensive breed lists for all species', () => {
    expect(BREEDS_BY_SPECIES.dog.length).toBeGreaterThan(50)
    expect(BREEDS_BY_SPECIES.cat.length).toBeGreaterThan(30)
    expect(BREEDS_BY_SPECIES.bird.length).toBeGreaterThan(20)
    expect(BREEDS_BY_SPECIES.rabbit.length).toBeGreaterThan(15)
    expect(BREEDS_BY_SPECIES.other.length).toBeGreaterThan(15)
  })

  it('filters breeds by species correctly', () => {
    const dogBreeds = getBreedsForSpecies('dog')
    expect(dogBreeds).toContain('Golden Retriever')
    expect(dogBreeds).toContain('Pastor Alemán')
    expect(dogBreeds).toContain('Mestizo')

    const catBreeds = getBreedsForSpecies('cat')
    expect(catBreeds).toContain('Siamés Moderno')
    expect(catBreeds).toContain('Persa')
    expect(catBreeds).not.toContain('Golden Retriever')
  })

  it('preserves existing custom breeds in options', () => {
    const options = getBreedSelectOptions('dog', 'Raza Rara Especial')
    expect(options[0]).toEqual({ value: 'Raza Rara Especial', label: 'Raza Rara Especial' })
  })

  it('returns grouped breeds when no species is provided', () => {
    const groups = getAllBreedsGrouped()
    expect(groups.length).toBe(5)
    expect(groups.map(g => g.label)).toContain('Perro')
    expect(groups.map(g => g.label)).toContain('Gato')
  })
})
