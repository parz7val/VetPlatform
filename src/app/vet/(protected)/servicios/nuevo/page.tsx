import { redirect } from 'next/navigation'

export const metadata = { title: 'Nuevo Servicio' }
export const dynamic = 'force-dynamic'

export default async function NewServicePage() {
  redirect('/vet/servicios?action=new')
}
