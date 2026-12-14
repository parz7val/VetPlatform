import { redirect } from 'next/navigation'

// La sección de consultas se unificó dentro de /vet/appointments.
// El detalle individual sigue accesible en /vet/records/[id].
export default function RecordsListPage() {
  redirect('/vet/appointments')
}
