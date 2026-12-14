type AppointmentContext = {
  ownerName:       string
  petSpecies:      string
  petBirthDate:    string | null
  modality:        'presencial' | 'videollamada'
  appointmentType: 'inmediata' | 'programada'
  preferredDate?:  string | null
}

function calcAge(birthDate: string | null): string {
  if (!birthDate) return 'edad no especificada'
  const months = Math.floor(
    (Date.now() - new Date(birthDate).getTime()) / (1000 * 60 * 60 * 24 * 30.5)
  )
  if (months < 2)  return 'menos de 2 meses'
  if (months < 12) return `${months} meses`
  const years = Math.floor(months / 12)
  return `${years} año${years > 1 ? 's' : ''}`
}

function getArticle(species: string): string {
  const feminine = ['gata', 'perra', 'coneja', 'tortuga', 'cobaya', 'hamster']
  return feminine.some(f => species.toLowerCase().includes(f)) ? 'una' : 'un'
}

export function buildAppointmentMessage(ctx: AppointmentContext): string {
  const article = getArticle(ctx.petSpecies)
  const age     = calcAge(ctx.petBirthDate)
  const when    = ctx.appointmentType === 'inmediata'
    ? 'de forma inmediata'
    : ctx.preferredDate
      ? `para el ${ctx.preferredDate}`
      : 'próximamente'

  return `Hola, soy ${ctx.ownerName}. Tengo ${article} ${ctx.petSpecies} de ${age} y me gustaría agendar una cita ${ctx.modality} ${when}. ¿Estás disponible?`
}
