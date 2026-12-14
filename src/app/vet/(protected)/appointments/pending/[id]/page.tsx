import { redirect } from 'next/navigation'

export default async function PendingAppointmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  redirect(`/vet/appointments/${id}`)
}
