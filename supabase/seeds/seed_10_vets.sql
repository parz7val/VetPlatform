-- =========================================================================
-- VETPLATFORM · Seed: 10 Veterinarios completos con servicios geolocalizados
-- =========================================================================

DO $$
DECLARE
  u_vets UUID[] := ARRAY[
    'a1000001-0000-0000-0000-000000000001'::UUID,
    'a1000001-0000-0000-0000-000000000002'::UUID,
    'a1000001-0000-0000-0000-000000000003'::UUID,
    'a1000001-0000-0000-0000-000000000004'::UUID,
    'a1000001-0000-0000-0000-000000000005'::UUID,
    'a1000001-0000-0000-0000-000000000006'::UUID,
    'a1000001-0000-0000-0000-000000000007'::UUID,
    'a1000001-0000-0000-0000-000000000008'::UUID,
    'a1000001-0000-0000-0000-000000000009'::UUID,
    'a1000001-0000-0000-0000-000000000010'::UUID
  ];
  p_vets UUID[] := ARRAY[NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL]::UUID[];
  i INT;
BEGIN
  -- 1. Crear usuarios auth para los 10 veterinarios
  FOR i IN 1..10 LOOP
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_vets[i]) THEN
      INSERT INTO auth.users (
        id, instance_id, aud, role,
        email, encrypted_password,
        email_confirmed_at, created_at, updated_at,
        raw_app_meta_data, raw_user_meta_data, is_super_admin
      ) VALUES (
        u_vets[i],
        '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated',
        'vet' || i || '@vetplatform-seed.dev',
        crypt('VetPlatform2024!', gen_salt('bf')),
        NOW(), NOW(), NOW(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        '{"role":"veterinarian"}'::jsonb,
        false
      );
    END IF;
  END LOOP;

  -- 2. Upsert de Perfiles Veterinarios
  -- Vet 1 · Madrid (Salamanca) · Dermatología
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[1], 'veterinarian', 'Dra. Laura Montserrat', 'vet1@vetplatform-seed.dev', '+34 910 100 001',
    'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=400&q=80',
    'Madrid', 'Comunidad de Madrid', 'España', 'Dermatología y Alergología Veterinaria',
    ST_SetSRID(ST_MakePoint(-3.68621, 40.42801), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[1] := (SELECT id FROM public.profiles WHERE user_id = u_vets[1]);

  -- Vet 2 · Barcelona (Eixample) · Oncología
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[2], 'veterinarian', 'Dr. Pau Giralt Roca', 'vet2@vetplatform-seed.dev', '+34 932 200 002',
    'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=400&q=80',
    'Barcelona', 'Cataluña', 'España', 'Oncología y Cirugía Laparoscópica',
    ST_SetSRID(ST_MakePoint(2.15430, 41.38950), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[2] := (SELECT id FROM public.profiles WHERE user_id = u_vets[2]);

  -- Vet 3 · Valencia (Ruzafa) · Nutrición y Exóticos
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[3], 'veterinarian', 'Dra. Carmen Bello Sanz', 'vet3@vetplatform-seed.dev', '+34 961 300 003',
    'https://images.unsplash.com/photo-1594824813591-9e7f78c93710?auto=format&fit=crop&w=400&q=80',
    'Valencia', 'Comunitat Valenciana', 'España', 'Nutrición Clínica y Medicina Preventiva',
    ST_SetSRID(ST_MakePoint(-0.37250, 39.46010), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[3] := (SELECT id FROM public.profiles WHERE user_id = u_vets[3]);

  -- Vet 4 · Sevilla (Triana) · Gastroenterología y Endoscopía
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[4], 'veterinarian', 'Dr. Alejandro Puerta', 'vet4@vetplatform-seed.dev', '+34 954 400 004',
    'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=400&q=80',
    'Sevilla', 'Andalucía', 'España', 'Gastroenterología y Endoscopía Digestiva',
    ST_SetSRID(ST_MakePoint(-6.00120, 37.38540), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[4] := (SELECT id FROM public.profiles WHERE user_id = u_vets[4]);

  -- Vet 5 · Bilbao (Indautxu) · Neurología
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[5], 'veterinarian', 'Dra. Itziar Olabarria', 'vet5@vetplatform-seed.dev', '+34 944 500 005',
    'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=400&q=80',
    'Bilbao', 'País Vasco', 'España', 'Neurología y Traumatología Veterinaria',
    ST_SetSRID(ST_MakePoint(-2.93560, 43.26440), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[5] := (SELECT id FROM public.profiles WHERE user_id = u_vets[5]);

  -- Vet 6 · Zaragoza (Casco) · Diagnóstico por Imagen y Felina
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[6], 'veterinarian', 'Dr. Rodrigo Lanuza Gil', 'vet6@vetplatform-seed.dev', '+34 976 600 006',
    'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=400&q=80',
    'Zaragoza', 'Aragón', 'España', 'Diagnóstico por Imagen y Medicina Felina',
    ST_SetSRID(ST_MakePoint(-0.87770, 41.65500), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[6] := (SELECT id FROM public.profiles WHERE user_id = u_vets[6]);

  -- Vet 7 · Málaga (Centro) · Cardiología
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[7], 'veterinarian', 'Dra. Sofía Ramos Torres', 'vet7@vetplatform-seed.dev', '+34 952 700 007',
    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
    'Málaga', 'Andalucía', 'España', 'Cardiología y Cirugía de Tejidos Blandos',
    ST_SetSRID(ST_MakePoint(-4.42140, 36.71940), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[7] := (SELECT id FROM public.profiles WHERE user_id = u_vets[7]);

  -- Vet 8 · Murcia (La Flota) · Reproducción y Urología
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[8], 'veterinarian', 'Dr. Tomás Egea Navarro', 'vet8@vetplatform-seed.dev', '+34 968 800 008',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    'Murcia', 'Región de Murcia', 'España', 'Reproducción Asistida y Urología Veterinaria',
    ST_SetSRID(ST_MakePoint(-1.13010, 37.99220), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[8] := (SELECT id FROM public.profiles WHERE user_id = u_vets[8]);

  -- Vet 9 · Valladolid (Parquesol) · Geriatría
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[9], 'veterinarian', 'Dra. Beatriz Herrero Alonso', 'vet9@vetplatform-seed.dev', '+34 983 900 009',
    'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&q=80',
    'Valladolid', 'Castilla y León', 'España', 'Geriatría y Fisioterapia Domiciliaria',
    ST_SetSRID(ST_MakePoint(-4.74900, 41.66450), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[9] := (SELECT id FROM public.profiles WHERE user_id = u_vets[9]);

  -- Vet 10 · San Sebastián (Gros) · Exóticos y Odontología
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country, specialty, location, is_available, is_available_for_calls)
  VALUES (u_vets[10], 'veterinarian', 'Dr. Mikel Aizpurua Etxarte', 'vet10@vetplatform-seed.dev', '+34 943 100 010',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    'San Sebastián', 'País Vasco', 'España', 'Medicina de Animales Exóticos y Odontología',
    ST_SetSRID(ST_MakePoint(-1.97890, 43.32160), 4326)::geography, true, true)
  ON CONFLICT (user_id) DO UPDATE SET
    role='veterinarian', full_name=EXCLUDED.full_name, specialty=EXCLUDED.specialty,
    avatar_url=EXCLUDED.avatar_url, location=EXCLUDED.location, is_available=true, is_available_for_calls=true;
  p_vets[10] := (SELECT id FROM public.profiles WHERE user_id = u_vets[10]);

  -- 3. Registrar en public.independent_vets para directorio y mapas
  FOR i IN 1..10 LOOP
    INSERT INTO public.independent_vets (id, user_id, full_name, avatar_url, email, phone, location, created_at, updated_at)
    SELECT p.id, p.user_id, p.full_name, p.avatar_url, p.email, p.phone, p.location, NOW(), NOW()
    FROM public.profiles p WHERE p.id = p_vets[i]
    ON CONFLICT (id) DO UPDATE SET
      full_name = EXCLUDED.full_name, avatar_url = EXCLUDED.avatar_url,
      location = EXCLUDED.location, updated_at = NOW();
  END LOOP;

  -- 4. Cargar Catálogo de Servicios Clínicos Geolocalizados por Veterinario
  DELETE FROM public.medical_services WHERE vet_id = ANY(p_vets);

  -- Vet 1 · Madrid
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[1], 'Consulta Dermatológica y Citología', 'Diagnóstico integral de dermatitis, alergias ambientales/alimentarias y otitis recurrentes con citología in situ.', 65.00, 45, 'presencial', true, '8h', false, 40.43510, -3.70320, 'C/ Fuencarral 88, Chamberí, Madrid', true, '{madrid}'),
  (p_vets[1], 'Ecocardiografía Doppler Color', 'Evaluación ecocardiográfica avanzada para detección precoz de cardiopatías congénitas y adquiridas.', 110.00, 60, 'presencial', true, '24h', false, 40.41490, -3.69410, 'Av. Menéndez Pelayo 12, Retiro, Madrid', true, '{madrid}'),
  (p_vets[1], 'Profilaxis Dental con Ultrasonido', 'Limpieza bucal profunda con pulido y fluorización bajo sedación monitorizada.', 130.00, 75, 'presencial', true, '24h', false, 40.41100, -3.70840, 'Plaza de la Paja 4, La Latina, Madrid', false, '{madrid}'),
  (p_vets[1], 'Teleconsulta de Seguimiento Dermatológico', 'Revisión online de evolución de tratamientos, lesiones cutáneas y ajuste farmacológico.', 25.00, 20, 'videollamada', true, '2h', false, 40.42801, -3.68621, 'Online / Consulta Virtual Madrid', true, '{madrid,spain}'),
  (p_vets[1], 'Urgencia Clínica 24h', 'Atención inmediata ante emergencias agudas, dificultad respiratoria o traumatismos.', 95.00, 30, 'ambas', true, 'never', false, 40.40260, -3.69700, 'C/ Embajadores 55, Arganzuela, Madrid', true, '{madrid}');

  -- Vet 2 · Barcelona
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[2], 'Consulta Oncológica y Estadiaje', 'Diagnóstico de masas tumorales, biopsia PAAF ecoguiada y diseño de protocolos terapéuticos.', 120.00, 60, 'presencial', true, '24h', false, 41.40380, 2.15690, 'C/ Verdi 34, Gràcia, Barcelona', true, '{cataluña}'),
  (p_vets[2], 'Fisioterapia y Rehabilitación Canina', 'Sesiones de hidroterapia, láser terapéutico y cinesiterapia para displasia o post-operatorio.', 75.00, 50, 'presencial', true, '8h', false, 41.37330, 2.15980, 'C/ Blai 22, Poble Sec, Barcelona', true, '{cataluña}'),
  (p_vets[2], 'Esterilización Laparoscópica Mínima Invasión', 'Ovariectomía endoscópica con mínima incisión, menor dolor postoperatorio y alta en 24h.', 280.00, 90, 'presencial', true, '24h', false, 41.40260, 2.11790, 'C/ Major de Sarrià 145, Sarrià, Barcelona', false, '{cataluña}'),
  (p_vets[2], 'Videoconsulta de Segunda Opinión Oncológica', 'Revisión telemática de informes histopatológicos y analíticas con el especialista.', 50.00, 30, 'videollamada', true, '4h', false, 41.38950, 2.15430, 'Online / Consulta Virtual Barcelona', true, '{cataluña,spain}');

  -- Vet 3 · Valencia
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[3], 'Plan Nutricional Clínico y Manejo de Obesidad', 'Cálculo de necesidades energéticas, dieta personalizada y seguimiento metabólico quincenal.', 55.00, 40, 'presencial', true, '2h', false, 39.48320, -0.35740, 'C/ Eugenia Viñes 12, Benimaclet, Valencia', true, '{comunitat-valenciana}'),
  (p_vets[3], 'Medicina y Vacunación de Pequeños Mamíferos', 'Chequeo general y vacunación de conejos, hurones, cobayas y erizos.', 42.00, 25, 'presencial', true, '2h', false, 39.48780, -0.39190, 'C/ Músico Izquierdo 5, Campanar, Valencia', true, '{comunitat-valenciana}'),
  (p_vets[3], 'Analítica Sanguínea Completa en 20 Minutos', 'Hemograma y panel bioquímico de 16 parámetros con resultados inmediatos en consulta.', 48.00, 20, 'presencial', true, '2h', false, 39.45860, -0.39770, 'Av. del Cid 28, Patraix, Valencia', true, '{comunitat-valenciana}'),
  (p_vets[3], 'Teleasesoramiento Dietético y Nutrición Casera', 'Formulación de dietas BARF / cocinadas balanceadas supervisadas por veterinario.', 35.00, 30, 'videollamada', true, '2h', false, 39.46010, -0.37250, 'Online / Consulta Virtual Valencia', true, '{comunitat-valenciana,spain}');

  -- Vet 4 · Sevilla
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[4], 'Endoscopía Digestiva Alta y Baja', 'Exploración visual gástrica y colónica para cuerpos extraños o biopsias no invasivas.', 180.00, 90, 'presencial', true, '24h', false, 37.38030, -6.01520, 'Av. República Argentina 25, Los Remedios, Sevilla', true, '{andalucia}'),
  (p_vets[4], 'Oftalmología y Test de Schirmer / Fluoresceína', 'Revisión corneal, tonometría para presión intraocular y tratamiento de úlceras.', 85.00, 45, 'presencial', true, '8h', false, 37.39150, -5.98300, 'Av. Luis de Morales 2, Nervión, Sevilla', true, '{andalucia}'),
  (p_vets[4], 'Desparasitación Preventiva y Test Leishmania', 'Protocolo completo antiparasitario interno/externo con test serológico rápido.', 40.00, 20, 'presencial', true, '2h', false, 37.39980, -5.98900, 'C/ Resolana 14, Macarena, Sevilla', true, '{andalucia}'),
  (p_vets[4], 'Consulta Etológica de Modificación de Conducta', 'Abordaje de ansiedad por separación, miedos fóbicos y conductas agresivas.', 70.00, 60, 'ambas', true, '8h', false, 37.38620, -5.99480, 'C/ Sierpes 44, Casco Antiguo, Sevilla', true, '{andalucia}');

  -- Vet 5 · Bilbao
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[5], 'Evaluación Neurológica y Reflejos', 'Diagnóstico de convulsiones, hernias discales, paresias y trastornos vestibulares.', 150.00, 75, 'presencial', true, '24h', false, 43.25880, -2.92400, 'C/ Henao 12, Abando, Bilbao', true, '{pais-vasco}'),
  (p_vets[5], 'Ecografía Abdominal Completa con Informe', 'Exploración de parénquima hepático, esplénico, renal y tracto urinario con dossier gráfico.', 95.00, 45, 'presencial', true, '8h', false, 43.26850, -2.94510, 'Av. Lehendakari Aguirre 30, Deusto, Bilbao', true, '{pais-vasco}'),
  (p_vets[5], 'Implantación de Microchip y Pasaporte Oficial', 'Identificación electrónica con chip homologado ISO y alta en el registro autonómico.', 32.00, 15, 'presencial', true, '2h', false, 43.25630, -2.93140, 'C/ Autonomía 52, Basurto, Bilbao', true, '{pais-vasco}');

  -- Vet 6 · Zaragoza
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[6], 'Medicina Felina Avanzada Cat-Friendly', 'Atención en sala exclusiva sin perros para gatos con insuficiencia renal o hipertiroidismo.', 65.00, 45, 'presencial', true, '8h', false, 41.65020, -0.87980, 'C/ Pedro Cerbuna 10, Universidad, Zaragoza', true, '{aragon}'),
  (p_vets[6], 'Estudio Radiológico Digital de Alta Resolución', 'Proyecciones radiológicas ortogonales para tórax, abdomen y articulaciones.', 70.00, 30, 'presencial', true, '8h', false, 41.64720, -0.91460, 'Av. Navarra 60, Delicias, Zaragoza', true, '{aragon}'),
  (p_vets[6], 'Hospitalización de Día y Soporte de Fluidos', 'Monitorización continua, fluidoterapia intravenosa y oxigenoterapia en cabina.', 90.00, 480, 'presencial', true, '2h', false, 41.65940, -0.92760, 'C/ Miralbueno 2, Miralbueno, Zaragoza', false, '{aragon}');

  -- Vet 7 · Málaga
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[7], 'Cardiología con Electrocardiograma y Holter', 'Estudio del ritmo cardíaco, diagnóstico de arritmias y pautas farmacológicas.', 115.00, 60, 'presencial', true, '24h', false, 36.72490, -4.47910, 'Av. de Plutarco 4, Teatinos, Málaga', true, '{andalucia}'),
  (p_vets[7], 'Acupuntura Veterinaria y Control del Dolor', 'Tratamiento holístico para animales geriátricos con artrosis o problemas vertebrales.', 60.00, 40, 'presencial', true, '8h', false, 36.71180, -4.38240, 'C/ Italia 12, Pedregalejo, Málaga', true, '{andalucia}'),
  (p_vets[7], 'Cirugía de Tejidos Blandos', 'Intervenciones programadas con anestesia inhalatoria y monitorización multiparamétrica.', 390.00, 150, 'presencial', true, '24h', false, 36.71830, -4.35670, 'Paseo Marítimo El Palo 77, El Palo, Málaga', false, '{andalucia}');

  -- Vet 8 · Murcia
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[8], 'Chequeo Geriátrico Completo Senior', 'Panel analítico sénior, tensión arterial, fondo de ojo y evaluación de movilidad.', 90.00, 60, 'presencial', true, '8h', false, 37.99450, -1.14200, 'Av. de la Paz 11, La Paz, Murcia', true, '{region-de-murcia}'),
  (p_vets[8], 'Urología Veterinaria y Cistoscopía', 'Manejo de cistitis idiopática, extracción de cálculos y sondaje ecoguiado.', 160.00, 75, 'presencial', true, '24h', false, 37.99920, -1.12710, 'Campus Espinardo s/n, Espinardo, Murcia', false, '{region-de-murcia}');

  -- Vet 9 · Valladolid
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[9], 'Atención Veterinaria Domiciliaria Geriátrica', 'Visita en el hogar sin estrés para chequeos, toma de muestras y medicación.', 75.00, 50, 'presencial', true, '8h', true, 41.65920, -4.72990, 'C/ Arca Real 5, La Victoria, Valladolid', true, '{castilla-y-leon}'),
  (p_vets[9], 'Ozonoterapia y Regeneración Tisular', 'Terapia complementaria para heridas tórpidas, fístulas y soporte osteoarticular.', 55.00, 35, 'presencial', true, '8h', false, 41.66870, -4.72340, 'C/ Rondilla de Santa Teresa 28, Rondilla, Valladolid', true, '{castilla-y-leon}');

  -- Vet 10 · San Sebastián
  INSERT INTO public.medical_services (vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions) VALUES
  (p_vets[10], 'Medicina de Animales Exóticos y Aves', 'Consulta especializada para psitácidas, paseriformes, reptiles y micromamíferos.', 55.00, 40, 'presencial', true, '2h', false, 43.31680, -1.99590, 'C/ Miracruz 55, Antiguo, San Sebastián', true, '{pais-vasco}'),
  (p_vets[10], 'Odontología y Limpieza de Dientes en Roedores', 'Limpieza dental, limado de incisivos y muelas bajo anestesia inhalatoria.', 80.00, 45, 'presencial', true, '8h', false, 43.31420, -1.97650, 'C/ Altza 44, Altza, San Sebastián', false, '{pais-vasco}');

END $$;
