import { redirect } from 'next/navigation'

export const metadata = { title: 'Editar Servicio' }
export const dynamic = 'force-dynamic'

export default async function EditServicePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  redirect(`/vet/servicios?edit=${id}`)
}
