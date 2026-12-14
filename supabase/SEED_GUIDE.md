# Guía de Datos de Prueba (Seed Mock) — VetPlatform Platform

Esta guía documenta la estructura, cuentas, credenciales y catálogo de datos precargados para el desarrollo local, pruebas manuales y tests automatizados (E2E / TDD).

---

## 🔐 Credenciales de Acceso Globales

Todas las cuentas de prueba creadas en el seed comparten la misma contraseña:

> **Contraseña universal:** `VetPlatform2024!`

---

## 👥 Cuentas de Prueba

### 1. Super Administrador

* **Email:** `admin@example.com`
* **Rol:** `superadmin`
* **Propósito:** Gestión global de la plataforma, auditoría y panel de administración.

---

### 2. Veterinarios Profesionales (10 Cuentas)

Cada veterinario cuenta con perfil en `profiles`, registro en `independent_vets` (para mapas/geolocalización) y catálogo de servicios médicos (`medical_services`) georreferenciados en diferentes barrios de su ciudad:

| Email | Nombre | Ciudad / Especialidad | Servicios Destacados |
| :--- | :--- | :--- | :--- |
| `vet1@vetplatform-seed.dev` | **Dra. Laura Montserrat** | **Madrid** (Salamanca)<br>_Dermatología y Alergología_ | Consulta dermatológica, Ecocardiografía Doppler, Profilaxis dental, Urgencias 24h |
| `vet2@vetplatform-seed.dev` | **Dr. Pau Giralt Roca** | **Barcelona** (Eixample)<br>_Oncología y Laparoscopía_ | Consulta oncológica, Fisioterapia y rehabilitación, Esterilización laparoscópica |
| `vet3@vetplatform-seed.dev` | **Dra. Carmen Bello Sanz** | **Valencia** (Ruzafa)<br>_Nutrición y Exóticos_ | Plan nutricional y obesidad, Analítica exprés en 20 min, Vacunación exóticos |
| `vet4@vetplatform-seed.dev` | **Dr. Alejandro Puerta** | **Sevilla** (Triana)<br>_Gastroenterología y Endoscopía_ | Endoscopia digestiva, Oftalmología y test de Schirmer, Etología canina |
| `vet5@vetplatform-seed.dev` | **Dra. Itziar Olabarria** | **Bilbao** (Indautxu)<br>_Neurología y Traumatología_ | Evaluación neurológica, Ecografía abdominal completa, Microchip oficial |
| `vet6@vetplatform-seed.dev` | **Dr. Rodrigo Lanuza Gil** | **Zaragoza** (Casco)<br>_Diagnóstico por Imagen y Felina_ | Medicina felina Cat-Friendly, Radiología digital HD, Hospitalización de día |
| `vet7@vetplatform-seed.dev` | **Dra. Sofía Ramos Torres** | **Málaga** (Centro)<br>_Cardiología y Tejidos Blandos_ | Cardiología y Holter ECG, Acupuntura y dolor, Cirugía de tejidos blandos |
| `vet8@vetplatform-seed.dev` | **Dr. Tomás Egea Navarro** | **Murcia** (La Flota)<br>_Reproducción y Urología_ | Chequeo geriátrico integral, Urología y cistoscopía láser, Citología de masas |
| `vet9@vetplatform-seed.dev` | **Dra. Beatriz Herrero Alonso** | **Valladolid** (Parquesol)<br>_Geriatría y Fisioterapia_ | Visitas geriátricas a domicilio, Ozonoterapia médica, TAC diagnóstico |
| `vet10@vetplatform-seed.dev` | **Dr. Mikel Aizpurua Etxarte** | **San Sebastián** (Gros)<br>_Animales Exóticos y Odontología_ | Consulta de exóticos y aves, Terapia láser de baja potencia, Odontología |

---

### 3. Tutores y Mascotas (8 Tutores · 16 Mascotas)

Cada tutor cuenta con 2 mascotas registradas con fotografías de alta resolución, microchip, pesos y notas clínicas:

| Tutor (Email) | Ciudad | Mascotas | Especie, Raza y Detalles |
| :--- | :--- | :--- | :--- |
| `tutor.test@example.com`<br>_(Carlos Méndez - E2E)_ | Madrid | **Max**<br>**Luna** | • Perro: Golden Retriever (28.5 kg, Macho, chip: `981098102345001`)<br>• Gata: Siamés (4.2 kg, Hembra, chip: `981098102345002`) |
| `maria.garcia@example.com`<br>_(María García)_ | Barcelona | **Thor**<br>**Bella** | • Perro: Bulldog Francés (13.0 kg, Macho, chip: `981098102345003`)<br>• Gata: Maine Coon (6.1 kg, Hembra, chip: `981098102345004`) |
| `david.sanchez@example.com`<br>_(David Sánchez)_ | Valencia | **Milo**<br>**Tambor** | • Perro: Beagle (14.5 kg, Macho, chip: `981098102345005`)<br>• Conejo: Belier Enano (2.1 kg, Macho, chip: `981098102345006`) |
| `elena.ruiz@example.com`<br>_(Elena Ruiz)_ | Sevilla | **Kira**<br>**Pipo** | • Perra: Pastor Alemán (31.0 kg, Hembra, chip: `981098102345007`)<br>• Ave: Canario Timbrado (30g, Macho, chip: `981098102345008`) |
| `lucia.martinez@example.com`<br>_(Lucía Martínez)_ | Bilbao | **Simba**<br>**Nala** | • Gato: British Shorthair (5.5 kg, Macho, chip: `981098102345009`)<br>• Perra: Border Collie (19.2 kg, Hembra, chip: `981098102345010`) |
| `alejandro.torres@example.com`<br>_(Alejandro Torres)_ | Málaga | **Rocky**<br>**Chloe** | • Perro: Schnauzer Miniatura (7.8 kg, Macho, chip: `981098102345011`)<br>• Gata: Persa (4.0 kg, Hembra, chip: `981098102345012`) |
| `valentina.lopez@example.com`<br>_(Valentina López)_ | Zaragoza | **Toby**<br>**Mia** | • Perro: Husky Siberiano (25.4 kg, Macho, chip: `981098102345013`)<br>• Gata: Europeo Común (3.9 kg, Hembra, chip: `981098102345014`) |
| `javier.fernandez@example.com`<br>_(Javier Fernández)_ | San Sebastián | **Bruno**<br>**Lucas** | • Perro: Jack Russell Terrier (6.5 kg, Macho, chip: `981098102345015`)<br>• Ave: Loro Gris Africano (450g, Macho, chip: `981098102345016`) |

---

## 🏥 Datos Clínicos y Facturación

El seed genera automáticamente para cada mascota:
1. **Cita médica pasada (`completed`)** asociada al servicio del catálogo del veterinario (`appointment_services`).
2. **Ficha Médica SOAP (`medical_records`)** con examen físico, diagnóstico clínico detallado, tratamiento, notas y fecha de próxima revisión.
3. **Receta Electrónica (`prescriptions`)** con pauta farmacológica estructurada (Apoquel, Convenia, Milbemax, Cerenia, Pronefra, etc.) e instrucciones dietéticas.
4. **Factura Oficial (`invoices`)** con número correlativo, desglose de base e IVA (16%), líneas de servicio (`invoice_items`) y transacción de pago completada (`payments`).
5. **Cita futura programada (`confirmed` / `pending`)** presencial o por videollamada para verificar el calendario y las salas de telemedicina.
6. **Permiso de acceso médico (`pet_access`)** con nivel `write` para el veterinario asignado.

---

## 🛍️ Catálogo de la Tienda (35+ Productos y Servicios)

### Categorías de Productos
* **Comida / Alimentación:** Piensos de salmón y arroz para perros, comida húmeda gourmet de salmón y gambas para gatos, snacks dentales con clorofila, heno verde de montaña con manzanilla para conejos, pellets extrusionados, mixtura premium para aves.
* **Juguetes:** Mordedores de caucho vulcanizado ultra-resistentes, torres rascadoras multinivel con sisal (145cm), cañas telescópicas con plumas y catnip, túneles plegables crujientes para conejos, parques de madera para aves.
* **Accesorios:** Arneses ergonómicos antitirones reflectantes Pro, correas de adiestramiento de 3 metros, camas viscoelásticas ortopédicas Memory Foam, fuentes de agua automáticas inox (3L), transportadoras homologadas IATA.
* **Higiene:** Champú hipoalergénico de avena y aloe vera, arena aglomerante de bentonita con carbón activo (12kg), cepillos deslanadores profesionales anti-muda, cortaúñas con luz LED, toallitas antisépticas con clorhexidina.
* **Moda:** Chubasqueros impermeables reflectantes con forro polar.

### Servicios de Tienda (`item_type = 'service'`)
* *Sesión de Peluquería Canina y Spa Completo* (60 min)
* *Baño Deslanador y Arreglo Higiénico Felino* (45 min)
* *Sesión de Adiestramiento Canino y Educación en Positivo* (60 min)
* *Paseo Canino Diario Personalizado (Bono 5 Paseos)* (45 min)
* *Cuidado a Domicilio para Gatos y Mascotas Pequeñas* (30 min)

### Compras Verificadas y Reviews
* Los tutores cuentan con órdenes previas pagadas/completadas (`orders`, `order_items`).
* Reseñas y valoraciones verificadas de 4 y 5 estrellas (`product_reviews`) con comentarios realistas que superan el gate anti-fraude (`checkVerifiedPurchase`).

---

## 🚀 Cómo Ejecutar el Seed

### Opción 1: Con Supabase CLI (Desarrollo Local)
```bash
# Reiniciar la base de datos y ejecutar automáticamente supabase/seed.sql
supabase db reset
```

### Opción 2: Desde el Dashboard de Supabase / SQL Editor
1. Abre el panel de tu proyecto Supabase.
2. Ve a **SQL Editor** -> **New Query**.
3. Pega el contenido de `supabase/seed.sql` y presiona **Run**.

### Opción 3: Scripts Modulares
Si requieres ejecutar bloques de forma individual:
* `supabase/seeds/seed_10_vets.sql`: Solo los 10 veterinarios y sus servicios clínicos.
* `supabase/seeds/seed_products.sql`: Solo el catálogo de productos y servicios de la tienda.
* `supabase/seeds/seed_mock_data.sql`: Tutores, mascotas, consultas SOAP, recetas, facturación y reviews.
