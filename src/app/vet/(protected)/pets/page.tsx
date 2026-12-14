import { redirect } from 'next/navigation'

// La sección de pacientes fue migrada a /vet/patients (orientada a tutores).
// Este redirect preserva todos los links internos existentes que apuntan a /vet/pets.
export default function PetsPage() {
  redirect('/vet/patients')
}
