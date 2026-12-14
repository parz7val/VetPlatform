import { describe, it, expect } from 'vitest'
import { calculatePetCaloricNeeds } from '../autonomous-nutrition.service'

describe('Autonomous Nutrition Engine - Caloric Computation', () => {
  it('should calculate resting and maintenance energy for adult neutered dog', () => {
    // 10kg dog -> RER = 70 * (10^0.75) ~ 393.6 kcal
    // Adult neutered multiplier = 1.4 -> ~551 kcal
    const calories = calculatePetCaloricNeeds({
      species: 'dog',
      weight: 10,
      neutered: true,
      ageMonths: 36,
      recentActivityMinutesAvg: 45,
    })

    expect(calories).toBeGreaterThan(500)
    expect(calories).toBeLessThan(650)
  })

  it('should adjust calories upward for growing puppies under 4 months', () => {
    const puppyCalories = calculatePetCaloricNeeds({
      species: 'dog',
      weight: 5,
      neutered: false,
      ageMonths: 3,
    })

    const adultCalories = calculatePetCaloricNeeds({
      species: 'dog',
      weight: 5,
      neutered: false,
      ageMonths: 24,
    })

    expect(puppyCalories).toBeGreaterThan(adultCalories)
  })

  it('should adjust calories downward if pet is experiencing weight gain', () => {
    const baseline = calculatePetCaloricNeeds({
      species: 'dog',
      weight: 12,
      neutered: true,
      ageMonths: 48,
      weightDeltaKg: 0,
    })

    const gainingWeight = calculatePetCaloricNeeds({
      species: 'dog',
      weight: 12,
      neutered: true,
      ageMonths: 48,
      weightDeltaKg: 1.2,
    })

    expect(gainingWeight).toBeLessThan(baseline)
  })
})
