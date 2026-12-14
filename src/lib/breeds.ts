/**
 * Diccionario canónico y completo de razas y especies adaptado a España (RSCE / Catálogos Veterinarios)
 */

export const BREEDS_BY_SPECIES: Record<string, string[]> = {
  dog: [
    'Mestizo',
    'Akita Americano',
    'Akita Inu',
    'Alano Español',
    'Alaskan Malamute',
    'American Bully',
    'American Pit Bull Terrier',
    'American Staffordshire Terrier',
    'Basset Hound',
    'Beagle',
    'Bernés de la Montaña (Boyero de Berna)',
    'Bichón Frisé',
    'Bichón Habanero',
    'Bichón Maltés',
    'Bloodhound (San Huberto)',
    'Bobtail (Viejo Pastor Inglés)',
    'Bodeguero Andaluz (Ratonero Bodeguero)',
    'Border Collie',
    'Borzoi',
    'Boston Terrier',
    'Boxer',
    'Boyero de Flandes',
    'Braco Alemán de Pelo Corto',
    'Braco de Weimar (Weimaraner)',
    'Bulldog Americano',
    'Bulldog Francés',
    'Bulldog Inglés',
    'Bullmastiff',
    'Bull Terrier',
    'Bull Terrier Miniatura',
    'Cairn Terrier',
    'Cane Corso (Mastín Italiano)',
    'Caniche (Poodle Gigante / Estándar)',
    'Caniche (Poodle Mediano)',
    'Caniche (Poodle Enano / Mini Toy)',
    'Carlino (Pug)',
    'Cavalier King Charles Spaniel',
    'Chihuahua',
    'Chow Chow',
    'Cocker Spaniel Americano',
    'Cocker Spaniel Inglés',
    'Collie de Pelo Largo (Rough Collie)',
    'Collie de Pelo Corto (Smooth Collie)',
    'Corgi Galés de Cardigan',
    'Corgi Galés de Pembroke',
    'Dachshund (Teckel / Perro Salchicha)',
    'Dálmata',
    'Dóberman Pinscher',
    'Dogo Argentino',
    'Dogo Canario (Presa Canario)',
    'Dogo de Burdeos',
    'English Setter',
    'Epagneul Bretón',
    'Fila Brasileiro',
    'Fox Terrier (Pelo de Alambre)',
    'Fox Terrier (Pelo Liso)',
    'Galgo Español',
    'Galgo Inglés (Greyhound)',
    'Golden Retriever',
    'Gos d\'Atura Català (Pastor Catalán)',
    'Gran Danés (Dogo Alemán)',
    'Husky Siberiano',
    'Jack Russell Terrier',
    'Labrador Retriever',
    'Lebrel Afgano',
    'Lhasa Apso',
    'Lobero Irlandés',
    'Maltipoo',
    'Mastiff (Mastín Inglés)',
    'Mastín del Pirineo',
    'Mastín Español',
    'Mastín Napolitano',
    'Mastín Tibetano',
    'Pachón Navarro',
    'Papillon',
    'Parson Russell Terrier',
    'Pastor Alemán',
    'Pastor Australiano (Aussie)',
    'Pastor Belga (Groenendael)',
    'Pastor Belga (Malinois)',
    'Pastor Belga (Tervueren)',
    'Pastor Blanco Suizo',
    'Pastor de las Islas Shetland (Sheltie)',
    'Pastor Ganadero Australiano (Blue Heeler)',
    'Pastor Holandés',
    'Pastor Mallorquín (Ca de Bestiar)',
    'Pastor Vasco (Euskal Artzain Txakurra)',
    'Pekinés',
    'Perro de Agua Español',
    'Perro de Agua Portugués',
    'Perro sin Pelo del Perú',
    'Pinscher Alemán',
    'Pinscher Miniatura',
    'Podenco Andaluz',
    'Podenco Canario',
    'Podenco Ibicenco',
    'Pointer Inglés',
    'Pomerania (Lulú de Pomerania)',
    'Presa Mallorquín (Ca de Bou)',
    'Ratonero Mallorquín (Ca Rater Mallorquí)',
    'Ratonero Valenciano (Gos Rater Valencià)',
    'Rottweiler',
    'Sabueso Español',
    'Saluki',
    'Samoyedo',
    'San Bernardo',
    'Schnauzer Estándar / Mediano',
    'Schnauzer Gigante',
    'Schnauzer Miniatura',
    'Setter Irlandés',
    'Shar Pei',
    'Shiba Inu',
    'Shih Tzu',
    'Silky Terrier Australiano',
    'Spaniel Bretón',
    'Springer Spaniel Inglés',
    'Staffordshire Bull Terrier (Staffy)',
    'Terranova',
    'Tibetan Terrier',
    'Vizsla (Braco Húngaro)',
    'West Highland White Terrier (Westie)',
    'Whippet',
    'Xoloitzcuintle',
    'Yorkshire Terrier',
    'Otro / Sin raza definida',
  ],

  cat: [
    'Común Europeo / Mestizo',
    'Abisinio',
    'American Curl',
    'American Shorthair',
    'American Wirehair',
    'Angora Turco',
    'Azul Ruso',
    'Balinés',
    'Bengalí (Bengala)',
    'Birmano (Sagrado de Birmania)',
    'Bobtail Americano',
    'Bobtail Japonés',
    'Bombay',
    'Bosque de Noruega',
    'British Longhair',
    'British Shorthair',
    'Burmés (Birmano de Pelo Corto)',
    'Burmilla',
    'Chartreux (Cartujo)',
    'Cornish Rex',
    'Devon Rex',
    'Don Sphynx (Donskoy)',
    'Esfinge (Sphynx)',
    'Exótico de Pelo Corto',
    'Habana Brown',
    'Himalayo',
    'Javanés',
    'Korat',
    'LaPerm',
    'Maine Coon',
    'Manx',
    'Mau Egipcio',
    'Munchkin',
    'Neva Masquerade',
    'Noruego del Bosque',
    'Ocicat',
    'Oriental de Pelo Corto',
    'Oriental de Pelo Largo',
    'Persa',
    'Peterbald',
    'Pixie Bob',
    'Ragdoll',
    'Ragamuffin',
    'Rex Selkirk',
    'Savannah',
    'Scottish Fold',
    'Scottish Straight',
    'Siamés Moderno',
    'Siamés Tradicional (Thai)',
    'Siberiano',
    'Singapura',
    'Snowshoe',
    'Somalí',
    'Tonkinés',
    'Toyger',
    'Van Turco',
    'Otro / Sin raza definida',
  ],

  bird: [
    'Mestizo / Silvestre',
    'Agapornis Fischeri (Inseparable)',
    'Agapornis Personatus',
    'Agapornis Roseicollis',
    'Amazonas (Loro Real)',
    'Cacatúa Alba (Blanca)',
    'Cacatúa de Moño Amarillo (Galerita)',
    'Cacatúa Ninfa (Cockatiel)',
    'Cacatúa Rosa (Galah)',
    'Caique',
    'Canario de Canto (Roller, Timbrado Español)',
    'Canario de Color',
    'Canario de Postura (Gloster, Moñudo)',
    'Cardelan (Cardenal)',
    'Caturrita / Cotorrita',
    'Cotorra Argentina (Monje / Kramer)',
    'Cotorra del Sol (Aratinga)',
    'Diamante de Gould',
    'Diamante Mandarín (Zebra Finch)',
    'Eclectus',
    'Guacamayo Azul y Amarillo (Ara ararauna)',
    'Guacamayo Escarlata / Rojo (Ara macao)',
    'Guacamayo Militar (Ara militaris)',
    'Guacamayo Severo',
    'Jilguero Español / Europeo',
    'Loro Gris Africano (Yaco)',
    'Loro Cabeza Amarilla',
    'Loro Frentiazul',
    'Paloma Mensajera / Doméstica',
    'Papagayo Senegalés (Youyou)',
    'Periquito Australiano',
    'Periquito de Bourkei',
    'Periquito Inglés',
    'Periquito Ondulado',
    'Pinzón Canario',
    'Rosella de Pennant / Oriental',
    'Tórtola Diamante',
    'Tórtola Turca',
    'Tucán Toco',
    'Otro / Especie no listada',
  ],

  rabbit: [
    'Mestizo',
    'American',
    'Angora Francés',
    'Angora Gigante',
    'Angora Inglés',
    'Belier Francés (Orejas Caídas)',
    'Belier Holandés (Holland Lop)',
    'Belier Inglés',
    'Belier Miniatura (Mini Lop)',
    'Cabeza de León (Lionhead)',
    'California',
    'Chinchilla Estándar / Gigante',
    'Dutch (Holandés)',
    'Enano de Hotot',
    'Enano Holandés (Netherland Dwarf)',
    'Flemish Giant (Gigante de Flandes)',
    'Harlequín',
    'Havana',
    'Himalayo',
    'Leonado de Borgoña',
    'Mini Rex',
    'Mini Satin',
    'Nueva Zelanda Blanco / Rojo',
    'Polonés (Britannia Petite)',
    'Punto Inglés (English Spot)',
    'Rex Estándar',
    'Satin',
    'Silver Fox',
    'Tan (Fuego)',
    'Teddy Dwarf',
    'Otro / Sin raza definida',
  ],

  other: [
    'Hurón Doméstico (Mustela)',
    'Erizo Africano Pigmeo',
    'Cobaya (Pelo Corto - Americano)',
    'Cobaya (Abisinia - Remolinos)',
    'Cobaya (Peruana - Pelo Largo)',
    'Cobaya (Teddy / Skinny)',
    'Hámster Sirio (Dorado)',
    'Hámster Ruso (Enano)',
    'Hámster Roborovski',
    'Hámster Chino',
    'Chinchilla Doméstica',
    'Petauro del Azúcar (Sugar Glider)',
    'Rata Doméstica (Dumbo, Fancy)',
    'Ratón Doméstico (Mus musculus)',
    'Jerbo de Mongolia',
    'Tortuga Rusa (Testudo)',
    'Tortuga Mediterránea',
    'Tortuga de Orejas Rojas / Amarillas (Trachemys)',
    'Dragón Barbudo (Pogona)',
    'Gecko Leopardo',
    'Gecko Crestado',
    'Iguana Verde',
    'Camaleón Calyptratus (de Velo)',
    'Camaleón Pantera',
    'Pitón Real (Bola)',
    'Serpiente del Maíz (Pantherophis)',
    'Pez Betta Splendens',
    'Pez Guppy / Mollys / Platys',
    'Pez Goldfish (Carassius)',
    'Pez Disco / Escalar',
    'Pez Marino (Payaso, Cirujano)',
    'Ajolote Mexicano',
    'Rana Pacman / Arbórea',
    'Otro animal o especie exótica',
  ],
}

const SPECIES_LABELS: Record<string, string> = {
  dog: 'Perro',
  cat: 'Gato',
  bird: 'Ave',
  rabbit: 'Conejo',
  other: 'Otro',
}

/**
 * Obtiene las razas para una especie específica.
 * Si no se especifica especie o es inválida, retorna una lista general.
 */
export function getBreedsForSpecies(species?: string | null): string[] {
  if (!species) {
    return [
      ...BREEDS_BY_SPECIES.dog,
      ...BREEDS_BY_SPECIES.cat,
      ...BREEDS_BY_SPECIES.bird,
      ...BREEDS_BY_SPECIES.rabbit,
      ...BREEDS_BY_SPECIES.other,
    ]
  }

  const normalized = species.toLowerCase().trim()
  if (BREEDS_BY_SPECIES[normalized]) {
    return BREEDS_BY_SPECIES[normalized]
  }

  return BREEDS_BY_SPECIES.other
}

/**
 * Genera opciones formateadas para VpSelect a partir de una especie.
 * Si la mascota ya tiene una raza guardada que no está en la lista predeterminada,
 * se inserta al inicio de las opciones para garantizar compatibilidad total.
 */
export function getBreedSelectOptions(
  species?: string | null,
  currentBreed?: string | null
): { value: string; label: string }[] {
  const breeds = getBreedsForSpecies(species)
  const options = breeds.map(b => ({ value: b, label: b }))

  // Si la raza actual existe y no está en la lista, la agregamos como opción válida
  if (currentBreed && currentBreed.trim() && !breeds.includes(currentBreed.trim())) {
    options.unshift({ value: currentBreed.trim(), label: currentBreed.trim() })
  }

  return options
}

/**
 * Genera opciones agrupadas por especie para selectores globales
 */
export function getAllBreedsGrouped(currentBreed?: string | null): {
  label: string
  options: { value: string; label: string }[]
}[] {
  const groups = Object.entries(BREEDS_BY_SPECIES).map(([speciesKey, breeds]) => ({
    label: SPECIES_LABELS[speciesKey] || speciesKey,
    options: breeds.map(b => ({ value: b, label: b })),
  }))

  if (currentBreed && currentBreed.trim()) {
    const exists = Object.values(BREEDS_BY_SPECIES).some(list =>
      list.includes(currentBreed.trim())
    )
    if (!exists) {
      groups[0].options.unshift({
        value: currentBreed.trim(),
        label: currentBreed.trim(),
      })
    }
  }

  return groups
}
