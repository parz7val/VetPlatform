-- =========================================================================
-- VETPLATFORM MASTER SEED (supabase/seed.sql)
-- Auto-ejecutado por Supabase CLI en reset/start para desarrollo local y E2E
-- =========================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ─────────────────────────────────────────────────────────────────────────
-- BLOQUE 1 · SuperAdmin y Cuentas de Acceso Global
-- ─────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  admin_uid UUID := '00000000-0000-0000-0000-000000000001'::UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = admin_uid) THEN
    INSERT INTO auth.users (
      id, instance_id, aud, role,
      email, encrypted_password,
      email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data, is_super_admin
    ) VALUES (
      admin_uid,
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated',
      'admin@example.com',
      crypt('VetPlatform2024!', gen_salt('bf')),
      NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Super Administrador VetPlatform","role":"superadmin"}'::jsonb,
      true
    );
  END IF;

  INSERT INTO public.profiles (user_id, role, full_name, email, phone, city, country, is_available, is_available_for_calls)
  VALUES (admin_uid, 'superadmin', 'Super Administrador VetPlatform', 'admin@example.com', '+34 900 800 900', 'Madrid', 'España', true, true)
  ON CONFLICT (user_id) DO UPDATE
    SET role = 'superadmin', full_name = EXCLUDED.full_name, email = EXCLUDED.email;
END $$;

-- ─────────────────────────────────────────────────────────────────────────
-- BLOQUE 2 · 10 Veterinarios Completos con Cobertura Geográfica y Servicios
-- ─────────────────────────────────────────────────────────────────────────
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

-- ─────────────────────────────────────────────────────────────────────────
-- BLOQUE 3 · 8 Tutores (Pet Owners) Reales con Perfiles y Mascotas
-- ─────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  u_owners UUID[] := ARRAY[
    'b2000001-0000-0000-0000-000000000001'::UUID, -- Carlos Méndez (tutor.test@example.com)
    'b2000001-0000-0000-0000-000000000002'::UUID, -- María García Gómez
    'b2000001-0000-0000-0000-000000000003'::UUID, -- David Sánchez Morales
    'b2000001-0000-0000-0000-000000000004'::UUID, -- Elena Ruiz Beltrán
    'b2000001-0000-0000-0000-000000000005'::UUID, -- Lucía Martínez Prado
    'b2000001-0000-0000-0000-000000000006'::UUID, -- Alejandro Torres Vega
    'b2000001-0000-0000-0000-000000000007'::UUID, -- Valentina López Cruz
    'b2000001-0000-0000-0000-000000000008'::UUID  -- Javier Fernández Mora
  ];
  p_owners UUID[] := ARRAY[NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL]::UUID[];
  p_vets   UUID[];
  i INT;
BEGIN
  -- Obtener lista de IDs de perfiles de veterinarios para asignación
  SELECT array_agg(id ORDER BY email) INTO p_vets
  FROM public.profiles WHERE role = 'veterinarian';

  -- 1. Crear usuarios auth para los 8 tutores
  -- Tutor 1: Carlos Méndez (E2E & Dev)
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[1]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[1], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'tutor.test@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Carlos Méndez"}'::jsonb, false);
  END IF;

  -- Tutor 2: María García
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[2]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[2], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'maria.garcia@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"María García Gómez"}'::jsonb, false);
  END IF;

  -- Tutor 3: David Sánchez
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[3]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[3], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'david.sanchez@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"David Sánchez Morales"}'::jsonb, false);
  END IF;

  -- Tutor 4: Elena Ruiz
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[4]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[4], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'elena.ruiz@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Elena Ruiz Beltrán"}'::jsonb, false);
  END IF;

  -- Tutor 5: Lucía Martínez
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[5]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[5], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'lucia.martinez@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Lucía Martínez Prado"}'::jsonb, false);
  END IF;

  -- Tutor 6: Alejandro Torres
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[6]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[6], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'alejandro.torres@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Alejandro Torres Vega"}'::jsonb, false);
  END IF;

  -- Tutor 7: Valentina López
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[7]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[7], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'valentina.lopez@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Valentina López Cruz"}'::jsonb, false);
  END IF;

  -- Tutor 8: Javier Fernández
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[8]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[8], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'javier.fernandez@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Javier Fernández Mora"}'::jsonb, false);
  END IF;

  -- 2. Upsert de Perfiles de Tutores
  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country)
  VALUES (u_owners[1], 'pet_owner', 'Carlos Méndez', 'tutor.test@example.com', '+34 600 111 222',
    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80', 'Madrid', 'Comunidad de Madrid', 'España')
  ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, avatar_url = EXCLUDED.avatar_url;
  p_owners[1] := (SELECT id FROM public.profiles WHERE user_id = u_owners[1]);

  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country)
  VALUES (u_owners[2], 'pet_owner', 'María García Gómez', 'maria.garcia@example.com', '+34 611 222 333',
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80', 'Barcelona', 'Cataluña', 'España')
  ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, avatar_url = EXCLUDED.avatar_url;
  p_owners[2] := (SELECT id FROM public.profiles WHERE user_id = u_owners[2]);

  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country)
  VALUES (u_owners[3], 'pet_owner', 'David Sánchez Morales', 'david.sanchez@example.com', '+34 622 333 444',
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80', 'Valencia', 'Comunitat Valenciana', 'España')
  ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, avatar_url = EXCLUDED.avatar_url;
  p_owners[3] := (SELECT id FROM public.profiles WHERE user_id = u_owners[3]);

  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country)
  VALUES (u_owners[4], 'pet_owner', 'Elena Ruiz Beltrán', 'elena.ruiz@example.com', '+34 633 444 555',
    'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=300&q=80', 'Sevilla', 'Andalucía', 'España')
  ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, avatar_url = EXCLUDED.avatar_url;
  p_owners[4] := (SELECT id FROM public.profiles WHERE user_id = u_owners[4]);

  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country)
  VALUES (u_owners[5], 'pet_owner', 'Lucía Martínez Prado', 'lucia.martinez@example.com', '+34 644 555 666',
    'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80', 'Bilbao', 'País Vasco', 'España')
  ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, avatar_url = EXCLUDED.avatar_url;
  p_owners[5] := (SELECT id FROM public.profiles WHERE user_id = u_owners[5]);

  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country)
  VALUES (u_owners[6], 'pet_owner', 'Alejandro Torres Vega', 'alejandro.torres@example.com', '+34 655 666 777',
    'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=300&q=80', 'Málaga', 'Andalucía', 'España')
  ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, avatar_url = EXCLUDED.avatar_url;
  p_owners[6] := (SELECT id FROM public.profiles WHERE user_id = u_owners[6]);

  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country)
  VALUES (u_owners[7], 'pet_owner', 'Valentina López Cruz', 'valentina.lopez@example.com', '+34 666 777 888',
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80', 'Zaragoza', 'Aragón', 'España')
  ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, avatar_url = EXCLUDED.avatar_url;
  p_owners[7] := (SELECT id FROM public.profiles WHERE user_id = u_owners[7]);

  INSERT INTO public.profiles (user_id, role, full_name, email, phone, avatar_url, city, state, country)
  VALUES (u_owners[8], 'pet_owner', 'Javier Fernández Mora', 'javier.fernandez@example.com', '+34 677 888 999',
    'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80', 'San Sebastián', 'País Vasco', 'España')
  ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, avatar_url = EXCLUDED.avatar_url;
  p_owners[8] := (SELECT id FROM public.profiles WHERE user_id = u_owners[8]);

  -- 3. Mascotas de los Tutores con Imágenes Reales y Fichas Médicas Base
  -- Tutor 1: Carlos -> Max (Golden Retriever) y Luna (Siamés)
  INSERT INTO public.pets (owner_id, name, species, breed, gender, birth_date, weight, neutered, microchip, photo_url, notes, is_active, assigned_vet_id)
  VALUES
  (p_owners[1], 'Max', 'dog', 'Golden Retriever', 'male', '2022-05-10', 28.5, true, '981098102345001',
   'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=80',
   'Sociable y muy activo. Alergia leve a la picadura de pulga.', true, p_vets[1]),
  (p_owners[1], 'Luna', 'cat', 'Siamés', 'female', '2023-08-15', 4.2, true, '981098102345002',
   'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80',
   'Esterilizada. Muy tranquila, dieta de control de bolas de pelo.', true, p_vets[1])
  ON CONFLICT DO NOTHING;

  -- Tutor 2: María -> Thor (Bulldog Francés) y Bella (Maine Coon)
  INSERT INTO public.pets (owner_id, name, species, breed, gender, birth_date, weight, neutered, microchip, photo_url, notes, is_active, assigned_vet_id)
  VALUES
  (p_owners[2], 'Thor', 'dog', 'Bulldog Francés', 'male', '2021-11-20', 13.0, true, '981098102345003',
   'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=600&q=80',
   'Sensible a golpes de calor. Requiere limpieza periódica de pliegues nasales.', true, p_vets[2]),
  (p_owners[2], 'Bella', 'cat', 'Maine Coon', 'female', '2022-02-14', 6.1, false, '981098102345004',
   'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=600&q=80',
   'Pelaje denso, cepillado diario recomendado. Buen apetito.', true, p_vets[2])
  ON CONFLICT DO NOTHING;

  -- Tutor 3: David -> Milo (Beagle) y Tambor (Conejo Belier)
  INSERT INTO public.pets (owner_id, name, species, breed, gender, birth_date, weight, neutered, microchip, photo_url, notes, is_active, assigned_vet_id)
  VALUES
  (p_owners[3], 'Milo', 'dog', 'Beagle', 'male', '2023-01-10', 14.5, false, '981098102345005',
   'https://images.unsplash.com/photo-1505628346881-b72b27e84530?auto=format&fit=crop&w=600&q=80',
   'Gran olfato y apetito voraz. Control estricto de peso.', true, p_vets[3]),
  (p_owners[3], 'Tambor', 'rabbit', 'Belier Enano', 'male', '2023-09-01', 2.1, true, '981098102345006',
   'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=600&q=80',
   'Alimentación basada en heno ilimitado y verduras de hoja verde.', true, p_vets[3])
  ON CONFLICT DO NOTHING;

  -- Tutor 4: Elena -> Kira (Pastor Alemán) y Pipo (Canario)
  INSERT INTO public.pets (owner_id, name, species, breed, gender, birth_date, weight, neutered, microchip, photo_url, notes, is_active, assigned_vet_id)
  VALUES
  (p_owners[4], 'Kira', 'dog', 'Pastor Alemán', 'female', '2020-07-18', 31.0, true, '981098102345007',
   'https://images.unsplash.com/photo-1589941013453-ec89f33b5455?auto=format&fit=crop&w=600&q=80',
   'Excelente guardiana. Suplemento con condroprotectores articulares.', true, p_vets[4]),
  (p_owners[4], 'Pipo', 'bird', 'Canario Timbrado', 'male', '2023-04-12', 0.03, false, '981098102345008',
   'https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?auto=format&fit=crop&w=600&q=80',
   'Canto activo. Dieta de mixtura y fruta fresca 3 veces por semana.', true, p_vets[4])
  ON CONFLICT DO NOTHING;

  -- Tutor 5: Lucía -> Simba (British Shorthair) y Nala (Border Collie)
  INSERT INTO public.pets (owner_id, name, species, breed, gender, birth_date, weight, neutered, microchip, photo_url, notes, is_active, assigned_vet_id)
  VALUES
  (p_owners[5], 'Simba', 'cat', 'British Shorthair', 'male', '2022-10-05', 5.5, true, '981098102345009',
   'https://images.unsplash.com/photo-1533738363-b7f9aef128ce?auto=format&fit=crop&w=600&q=80',
   'Carácter apacible. Vacunación y desparasitación al día.', true, p_vets[5]),
  (p_owners[5], 'Nala', 'dog', 'Border Collie', 'female', '2021-06-30', 19.2, true, '981098102345010',
   'https://images.unsplash.com/photo-1503256207526-0d5d80fa2f47?auto=format&fit=crop&w=600&q=80',
   'Mucha energía mental y física. Practica agility.', true, p_vets[5])
  ON CONFLICT DO NOTHING;

  -- Tutor 6: Alejandro -> Rocky (Schnauzer Mini) y Chloe (Persa)
  INSERT INTO public.pets (owner_id, name, species, breed, gender, birth_date, weight, neutered, microchip, photo_url, notes, is_active, assigned_vet_id)
  VALUES
  (p_owners[6], 'Rocky', 'dog', 'Schnauzer Miniatura', 'male', '2022-03-25', 7.8, true, '981098102345011',
   'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=80',
   'Revisión periódica de triglicéridos. Muy juguetón.', true, p_vets[7]),
  (p_owners[6], 'Chloe', 'cat', 'Persa', 'female', '2023-11-11', 4.0, false, '981098102345012',
   'https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80',
   'Requiere higiene ocular diaria y cepillado suave.', true, p_vets[7])
  ON CONFLICT DO NOTHING;

  -- Tutor 7: Valentina -> Toby (Husky Siberiano) y Mia (Gata Común)
  INSERT INTO public.pets (owner_id, name, species, breed, gender, birth_date, weight, neutered, microchip, photo_url, notes, is_active, assigned_vet_id)
  VALUES
  (p_owners[7], 'Toby', 'dog', 'Husky Siberiano', 'male', '2021-12-01', 25.4, true, '981098102345013',
   'https://images.unsplash.com/photo-1537151625747-768eb6cf92b2?auto=format&fit=crop&w=600&q=80',
   'Pelaje de doble capa. Gran resistencia física.', true, p_vets[6]),
  (p_owners[7], 'Mia', 'cat', 'Europeo Común', 'female', '2024-01-20', 3.9, true, '981098102345014',
   'https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=600&q=80',
   'Rescatada, muy cariñosa y ronroneadora.', true, p_vets[6])
  ON CONFLICT DO NOTHING;

  -- Tutor 8: Javier -> Bruno (Jack Russell) y Lucas (Loro Gris)
  INSERT INTO public.pets (owner_id, name, species, breed, gender, birth_date, weight, neutered, microchip, photo_url, notes, is_active, assigned_vet_id)
  VALUES
  (p_owners[8], 'Bruno', 'dog', 'Jack Russell Terrier', 'male', '2023-05-14', 6.5, true, '981098102345015',
   'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=600&q=80',
   'Muy despierto e inteligente. Limpieza dental rutinaria.', true, p_vets[10]),
  (p_owners[8], 'Lucas', 'bird', 'Loro Gris Africano', 'male', '2020-08-08', 0.45, false, '981098102345016',
   'https://images.unsplash.com/photo-1552728089-57bdde30beb3?auto=format&fit=crop&w=600&q=80',
   'Vocabulario amplio. Requiere juguetes interactivos de madera y enriquecimiento ambiental.', true, p_vets[10])
  ON CONFLICT DO NOTHING;

END $$;

-- ─────────────────────────────────────────────────────────────────────────
-- BLOQUE 4 · Historial Clínico Completo (Citas, Fichas, Recetas, Facturación)
-- ─────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  r_pet RECORD;
  v_vet_id UUID;
  v_vet_user_id UUID;
  v_service_id UUID;
  v_service_price NUMERIC(10,2);
  v_appt_id UUID;
  v_invoice_id UUID;
  v_invoice_num INT;
  v_med_rec_id UUID;
  v_rx_id UUID;
  v_past_date DATE;
  v_future_date DATE;
  v_diag TEXT;
  v_treat TEXT;
  v_meds JSONB;
  v_notes TEXT;
  v_reason TEXT;
  v_idx INT := 0;
BEGIN
  FOR r_pet IN (SELECT id, owner_id, name, species, assigned_vet_id FROM public.pets WHERE is_active = true) LOOP
    v_idx := v_idx + 1;

    -- Seleccionar veterinario asignado o rotar entre los existentes
    v_vet_id := r_pet.assigned_vet_id;
    IF v_vet_id IS NULL THEN
      SELECT id INTO v_vet_id FROM public.profiles WHERE role = 'veterinarian' LIMIT 1 OFFSET (v_idx % 10);
    END IF;

    SELECT user_id INTO v_vet_user_id FROM public.profiles WHERE id = v_vet_id;

    -- Garantizar pet_access
    IF v_vet_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.pet_access WHERE pet_id = r_pet.id AND vet_id = v_vet_user_id) THEN
      INSERT INTO public.pet_access (pet_id, vet_id, is_active, permissions_level)
      VALUES (r_pet.id, v_vet_user_id, true, 'write');
    END IF;

    -- Obtener servicio clínico del catálogo del vet
    SELECT id, price INTO v_service_id, v_service_price
    FROM public.medical_services
    WHERE vet_id = v_vet_id
    LIMIT 1;

    IF v_service_id IS NULL THEN
      v_service_price := 45.00;
    END IF;

    -- Fechas variadas
    v_past_date := CURRENT_DATE - (v_idx * 4 + 7);
    v_future_date := CURRENT_DATE + (v_idx * 3 + 2);

    -- Caso clínico según índice
    IF v_idx % 4 = 0 THEN
      v_reason := 'Revisión Anual y Protocolo Vacunal';
      v_diag := 'Examen físico completo sin hallazgos patológicos. Constantes vitales dentro de rango.';
      v_treat := 'Inoculación de refuerzo vacunal polivalente y desparasitación interna con milbemicina.';
      v_meds := '[{"name": "Vacuna Polivalente", "dose": "1 ml", "frequency": "Dosis anual", "duration": "Inmediata"}, {"name": "Milbemax", "dose": "1 comprimido", "frequency": "Cada 3 meses", "duration": "Continuo"}]'::jsonb;
      v_notes := 'Mascota muy tranquila y colaboradora. Se entrega carnet actualizado.';
    ELSIF v_idx % 4 = 1 THEN
      v_reason := 'Cuadro Gastroentérico y Vómitos Esporádicos';
      v_diag := 'Gastroenteritis aguda alimentaria leve con deshidratación menor al 5%.';
      v_treat := 'Terapia de soporte con fluidoterapia subcutánea, antiemético y dieta blanda gastrointestinal.';
      v_meds := '[{"name": "Cerenia 10mg/ml", "dose": "0.1 ml/kg", "frequency": "Cada 24h", "duration": "2 días"}, {"name": "Probiótico Enterococcus faecium", "dose": "1 sobre", "frequency": "Cada 24h", "duration": "7 días"}]'::jsonb;
      v_notes := 'Pautar ayuno de 8 horas y reintroducción paulatina de comida en tomas pequeñas.';
    ELSIF v_idx % 4 = 2 THEN
      v_reason := 'Prurito Intenso en Zona Lumbar y Orejas';
      v_diag := 'Dermatitis alérgica con sobreinfección bacteriana secundaria por rascado (otitis externa bilateral).';
      v_treat := 'Limpieza de conducto auditivo con limpiador ótico, gotas con antibiótico/antiinflamatorio y champú terapia.';
      v_meds := '[{"name": "Posatex Gotas Óticas", "dose": "4 gotas por oído", "frequency": "Cada 24h", "duration": "10 días"}, {"name": "Apoquel 5.4mg", "dose": "1/2 comp", "frequency": "Cada 12h", "duration": "14 días"}]'::jsonb;
      v_notes := 'Revisión obligatoria en 10 días para evaluar remisión de la otitis.';
    ELSE
      v_reason := 'Chequeo Preventivo y Limpieza Dental';
      v_diag := 'Gingivitis leve con acumulación de placa bacteriana grado I. Sin movilidad de piezas dentales.';
      v_treat := 'Profilaxis dental ultrasónica superficial y aplicación de gel protector con clorhexidina.';
      v_meds := '[{"name": "Gel Dentífrico Enzimático", "dose": "Aplicación directa", "frequency": "Diaria", "duration": "Rutina preventiva"}]'::jsonb;
      v_notes := 'Se recomienda incorporar snacks masticables de limpieza dental a su rutina.';
    END IF;

    -- 1. Cita Pasada (Completada)
    v_appt_id := gen_random_uuid();
    INSERT INTO public.appointments (
      id, pet_id, vet_id, owner_id, appointment_date, appointment_time,
      appointment_type, modality, is_virtual, duration, status, reason, notes, created_at, updated_at
    ) VALUES (
      v_appt_id, r_pet.id, v_vet_id, r_pet.owner_id, v_past_date, '10:30:00'::time,
      'programada', 'presencial', false, 30, 'completed', v_reason, v_notes,
      v_past_date::timestamptz - interval '3 days', v_past_date::timestamptz
    );

    IF v_service_id IS NOT NULL THEN
      INSERT INTO public.appointment_services (appointment_id, service_id, price_snapshot)
      VALUES (v_appt_id, v_service_id, v_service_price)
      ON CONFLICT DO NOTHING;
    END IF;

    -- 2. Factura y Pago
    v_invoice_id := gen_random_uuid();
    v_invoice_num := COALESCE((SELECT MAX(invoice_number) FROM public.invoices WHERE vet_id = v_vet_id), 100) + 1;
    
    INSERT INTO public.invoices (
      id, appointment_id, vet_id, invoice_number, status, subtotal, tax_amount, total, created_at, updated_at
    ) VALUES (
      v_invoice_id, v_appt_id, v_vet_id, v_invoice_num, 'paid',
      v_service_price, ROUND(v_service_price * 0.16, 2), ROUND(v_service_price * 1.16, 2),
      v_past_date::timestamptz, v_past_date::timestamptz
    );

    INSERT INTO public.invoice_items (id, invoice_id, service_name, unit_price, quantity, total_price, item_type)
    VALUES (
      gen_random_uuid(), v_invoice_id, v_reason, v_service_price, 1, v_service_price, 'service'
    );

    INSERT INTO public.payments (id, invoice_id, amount, payment_method, idempotency_key, status, created_at)
    VALUES (
      gen_random_uuid(), v_invoice_id, ROUND(v_service_price * 1.16, 2),
      'credit_card', gen_random_uuid(), 'completed', v_past_date::timestamptz
    );

    -- 3. Historial Médico (SOAP)
    v_med_rec_id := gen_random_uuid();
    INSERT INTO public.medical_records (
      id, pet_id, vet_id, visit_date, visit_type, reason, diagnosis, treatment, medications, notes, next_visit, created_at, updated_at
    ) VALUES (
      v_med_rec_id, r_pet.id, v_vet_id, v_past_date,
      CASE WHEN v_idx % 4 = 0 THEN 'vaccination' WHEN v_idx % 4 = 1 THEN 'consultation' ELSE 'checkup' END,
      v_reason, v_diag, v_treat, v_meds, v_notes, v_future_date, v_past_date::timestamptz, v_past_date::timestamptz
    );

    -- 4. Receta Electrónica
    v_rx_id := gen_random_uuid();
    INSERT INTO public.prescriptions (
      id, pet_id, vet_id, appointment_id, source_record_id, medications, diet_instructions, general_notes, created_at
    ) VALUES (
      v_rx_id, r_pet.id, v_vet_id, v_appt_id, v_med_rec_id, v_meds,
      'Mantener agua fresca siempre a libre disposición y administrar medicación junto con una toma de alimento.',
      v_notes, v_past_date::timestamptz
    );

    -- 5. Cita Futura (Confirmada o Pendiente)
    INSERT INTO public.appointments (
      id, pet_id, vet_id, owner_id, appointment_date, appointment_time,
      appointment_type, modality, is_virtual, duration, status, reason, notes, created_at, updated_at
    ) VALUES (
      gen_random_uuid(), r_pet.id, v_vet_id, r_pet.owner_id, v_future_date,
      (CASE WHEN v_idx % 2 = 0 THEN '11:00:00' ELSE '16:30:00' END)::time,
      'programada',
      CASE WHEN v_idx % 2 = 0 THEN 'presencial' ELSE 'videollamada' END,
      CASE WHEN v_idx % 2 = 0 THEN false ELSE true END,
      30,
      CASE WHEN v_idx % 2 = 0 THEN 'confirmed' ELSE 'pending' END,
      'Cita de Seguimiento y Control de Evolución',
      'Revisión clínica para comprobar respuesta al tratamiento instaurado.',
      NOW(), NOW()
    );

  END LOOP;
END $$;

-- ─────────────────────────────────────────────────────────────────────────
-- BLOQUE 5 · Catálogo Completo de la Tienda (35+ Productos y Servicios)
-- ─────────────────────────────────────────────────────────────────────────
DELETE FROM public.products;

INSERT INTO public.products (
  name, description, price, category, species, badge, item_type,
  image_url, images, views_count, is_active, requires_scheduling, duration_minutes
) VALUES

-- ═══════════════════════════════════════════════════════════════════════════
-- PERROS · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Pienso Salmón & Arroz Integral Criadores',
  'Alimento completo hipoalergénico con salmón fresco noruego, rico en ácidos grasos Omega-3 y Omega-6 para un pelaje sedoso y piel protegida. Saco de 12kg.',
  58.90, 'Comida', 'dog', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=800&q=80'],
  342, true, false, NULL
),
(
  'Snacks Dentales con Clorofila y Espirulina (Pack 28u)',
  'Barritas dentales masticables que previenen la formación de sarro, reducen la placa bacteriana y combaten el mal aliento.',
  14.50, 'Comida', 'dog', 'Recomendado', 'product',
  'https://images.unsplash.com/photo-1582798358481-d199fb7347bb?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1582798358481-d199fb7347bb?auto=format&fit=crop&w=800&q=80'],
  215, true, false, NULL
),
(
  'Juguete Mordedor de Caucho Natural Ultra-Resistente',
  'Mordedor de caucho vulcanizado sabor vainilla con cavidad interior rellenable de premios y patés. Ideal para calmar la ansiedad.',
  16.95, 'Juguetes', 'dog', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1576201836106-db1758fd1c97?auto=format&fit=crop&w=800&q=80'],
  420, true, false, NULL
),
(
  'Arnés Ergonómico Antitirones Reflectante Pro',
  'Arnés acolchado de malla transpirable con doble anilla de sujeción (pecho y espalda) y costuras reflectantes 3M para máxima visibilidad nocturna.',
  29.99, 'Accesorios', 'dog', 'Premium', 'product',
  'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=800&q=80'],
  512, true, false, NULL
),
(
  'Correa de Adiestramiento Multiposición 3 Metros',
  'Correa resistente de nylon trenzado con mosquetones de acero inoxidable giratorios 360°. Ajustable en 3 longitudes.',
  19.50, 'Accesorios', 'dog', NULL, 'product',
  'https://images.unsplash.com/photo-1535294435445-d7249524ef2e?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1535294435445-d7249524ef2e?auto=format&fit=crop&w=800&q=80'],
  178, true, false, NULL
),
(
  'Champú Hipoalergénico de Avena y Aloe Vera',
  'Fórmula dermatológica libre de sulfatos y parabenos formulada para perros con dermatitis, picores o piel sensible (500ml).',
  18.20, 'Higiene', 'dog', 'Plan Vital', 'product',
  'https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&q=80'],
  290, true, false, NULL
),
(
  'Cama Ortopédica Viscoelástica Memory Foam',
  'Cama ergonómica con espuma viscoelástica que alivia la presión articular en perros senior o con displasia. Funda lavable hidrófuga.',
  64.99, 'Accesorios', 'dog', 'Premium', 'product',
  'https://images.unsplash.com/photo-1591946614720-90a587da4a36?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1591946614720-90a587da4a36?auto=format&fit=crop&w=800&q=80'],
  630, true, false, NULL
),
(
  'Chubasquero Impermeable Reflectante con Forro Polar',
  'Abrigo técnico cortavientos impermeable con cuello alto ajustable y banda elástica para las patas traseras.',
  24.95, 'Moda', 'dog', 'Oferta', 'product',
  'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=800&q=80'],
  188, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- GATOS · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Arena Aglomerante de Bentonita & Carbón Activo (12kg)',
  'Control absoluto de olores durante 30 días con fórmula 99.9% libre de polvo que cuida las vías respiratorias felinas.',
  21.90, 'Higiene', 'cat', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1545249390-6bdfa286032f?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1545249390-6bdfa286032f?auto=format&fit=crop&w=800&q=80'],
  560, true, false, NULL
),
(
  'Torre Rascador Multinivel con Hamaca y Sisal (145cm)',
  'Estructura robusta de madera revestida de felpa ultrasuave con postes reforzados de sisal natural y cueva refugio.',
  69.90, 'Juguetes', 'cat', 'Premium', 'product',
  'https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=800&q=80'],
  410, true, false, NULL
),
(
  'Comida Húmeda Gourmet Salmón y Gambas (Pack 12x85g)',
  'Paté húmedo sin cereales con trozos reales de pescado fresco y caldo aromático, rico en taurina y humedad para la salud renal.',
  17.80, 'Comida', 'cat', 'Nuevo', 'product',
  'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=800&q=80'],
  315, true, false, NULL
),
(
  'Fuente de Agua Automática Inox Silenciosa (3L)',
  'Bebedero de acero inoxidable 304 con bomba ultrasilenciosa (<20dB) y sistema de filtrado cuádruple de carbón activo.',
  38.50, 'Accesorios', 'cat', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1563865436874-9aef32095fad?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1563865436874-9aef32095fad?auto=format&fit=crop&w=800&q=80'],
  780, true, false, NULL
),
(
  'Caña Telescópica con Plumas Naturales y Catnip',
  'Varita flexible extensible hasta 90cm con colgantes intercambiables para estimular el instinto cazador felino.',
  9.99, 'Juguetes', 'cat', 'Oferta', 'product',
  'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80'],
  245, true, false, NULL
),
(
  'Cepillo Deslanador Profesional Anti-Muda',
  'Peine de cerdas de acero curvadas con botón expulsor de pelo para reducir la muda hasta un 90% y prevenir bolas de pelo.',
  15.50, 'Higiene', 'cat', 'Recomendado', 'product',
  'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80'],
  360, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- ROEDORES & CONEJOS · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Heno Verde de Montaña con Manzanilla & Diente de León (2kg)',
  'Heno aromático de corte largo secado al sol, alto en fibra bruta para un correcto desgaste dental y tránsito digestivo óptimo.',
  11.50, 'Comida', 'rabbit', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80'],
  195, true, false, NULL
),
(
  'Túnel Plegable de 3 Vías Crujiente para Conejos',
  'Túnel de poliéster resistente con mirilla superior y papel crujiente integrado que despierta la curiosidad de conejos y cobayas.',
  13.90, 'Juguetes', 'rabbit', NULL, 'product',
  'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80'],
  140, true, false, NULL
),
(
  'Pellets Extrusionados Completos para Conejos Adultos (3kg)',
  'Alimento homogéneo monocomponente que evita la selección de comida, sin azúcares añadidos ni granos de cereal enteros.',
  16.80, 'Comida', 'rabbit', 'Plan Vital', 'product',
  'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80'],
  165, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- AVES · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Mixtura Premium de Semillas Seleccionadas con Fruta (1kg)',
  'Mezcla limpia y equilibrada de alpiste, mijo rojo, linaza y trocitos de manzana deshidratada para canarios y periquitos.',
  8.95, 'Comida', 'bird', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1516205651411-aef33a44f7c2?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1516205651411-aef33a44f7c2?auto=format&fit=crop&w=800&q=80'],
  128, true, false, NULL
),
(
  'Parque de Juegos de Madera Natural para Aves',
  'Área de descanso y ejercicio con escaleras, columpios y cascabeles no tóxicos para periquitos, ninfas y agapornis.',
  18.50, 'Juguetes', 'bird', 'Nuevo', 'product',
  'https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?auto=format&fit=crop&w=800&q=80'],
  110, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- UNIVERSALES / OTRAS ESPECIES · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Transportadora Homologada IATA con Cierre de Seguridad',
  'Caja de transporte de alta resistencia para viajes en coche, tren o avión. Rejillas de ventilación metálicas y comedero colgante.',
  48.00, 'Accesorios', 'other', 'Premium', 'product',
  'https://images.unsplash.com/photo-1541599540903-216a46ca1dc0?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1541599540903-216a46ca1dc0?auto=format&fit=crop&w=800&q=80'],
  325, true, false, NULL
),
(
  'Cortaúñas Ergonómico con Luz LED y Tope de Seguridad',
  'Herramienta de corte con cuchilla de acero japonés y luz LED integrada que ilumina la vena para cortes seguros sin sangrado.',
  14.90, 'Higiene', 'dog', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80'],
  410, true, false, NULL
),
(
  'Toallitas Limpiadoras con Clorhexidina (Bote 100u)',
  'Toallitas húmedas antisépticas para higiene rápida de patas tras paseos, pliegues faciales, orejas y zona perianal.',
  10.50, 'Higiene', 'dog', 'Recomendado', 'product',
  'https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&q=80'],
  298, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- SERVICIOS DESTACADOS DE LA TIENDA (item_type = 'service')
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Sesión de Peluquería Canina y Spa Completo',
  'Baño con cosmética natural dermatológica, corte de raza a tijera o máquina, deslanado, vaciado de glándulas y corte de uñas.',
  45.00, 'Peluquería', 'dog', 'Top Ventas', 'service',
  'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80'],
  540, true, true, 60
),
(
  'Baño Deslanador y Arreglo Higiénico Felino',
  'Tratamiento especializado anti-estrés para gatos con eliminación de nudos, cepillado intensivo y corte higiénico.',
  38.00, 'Peluquería', 'cat', 'Recomendado', 'service',
  'https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=800&q=80'],
  290, true, true, 45
),
(
  'Sesión de Adiestramiento Canino y Educación en Positivo',
  'Sesión individual con educador canino acreditado para resolución de tirones de correa, socialización o pautas de cachorro.',
  50.00, 'Educación', 'dog', 'Premium', 'service',
  'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=800&q=80'],
  430, true, true, 60
),
(
  'Paseo Canino Diario Personalizado (Bono 5 Paseos)',
  'Paseos individuales de 45 minutos adaptados a las necesidades energéticas de tu perro con reporte fotográfico y mapa GPS.',
  60.00, 'Cuidado', 'dog', 'Top Ventas', 'service',
  'https://images.unsplash.com/photo-1535294435445-d7249524ef2e?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1535294435445-d7249524ef2e?auto=format&fit=crop&w=800&q=80'],
  380, true, true, 45
),
(
  'Cuidado a Domicilio para Gatos y Mascotas Pequeñas',
  'Visita a tu hogar durante vacaciones para alimentación, limpieza de arenero/jaula, medicación y tiempo de juego cariñoso.',
  22.00, 'Cuidado', 'cat', 'Nuevo', 'service',
  'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80'],
  210, true, true, 30
);

-- ─────────────────────────────────────────────────────────────────────────
-- BLOQUE 6 · Órdenes Simuladas y Valoraciones Verificadas de la Tienda
-- ─────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  r_owner RECORD;
  r_prod  RECORD;
  v_order_id UUID;
  v_prod_idx INT := 0;
  v_comments TEXT[] := ARRAY[
    'Calidad excelente. A mi perro le encantó desde el primer día y el envío llegó en menos de 24 horas.',
    'Increíble producto. Muy buenos materiales y acabados de primera. 100% recomendado.',
    'La mejor compra que he hecho para mi gato. Ya no quiere separarse de él.',
    'Muy buena relación calidad-precio. Cumple exactamente con la descripción del catálogo.',
    'Servicio impecable y atención de diez. Se nota el cariño y la profesionalidad.',
    'Súper práctico y fácil de limpiar. Ha mejorado mucho la rutina diaria de mi mascota.'
  ];
BEGIN
  -- Iterar sobre los tutores para crear compras y reviews verificadas
  FOR r_owner IN (SELECT id, full_name FROM public.profiles WHERE role = 'pet_owner') LOOP
    -- Crear 1 orden completada de compra
    v_order_id := gen_random_uuid();
    INSERT INTO public.orders (id, owner_id, status, total_amount, payment_method, shipping_address, created_at, updated_at)
    VALUES (
      v_order_id, r_owner.id, 'completed', 73.40, 'credit_card',
      'Calle Mayor 14, 3ºB, ' || COALESCE((SELECT city FROM public.profiles WHERE id = r_owner.id), 'Madrid'),
      NOW() - interval '10 days', NOW() - interval '8 days'
    );

    -- Asignar 2 productos a la orden
    FOR r_prod IN (
      SELECT id, name, price FROM public.products
      ORDER BY (CASE WHEN v_prod_idx % 2 = 0 THEN price ELSE views_count END)
      LIMIT 2 OFFSET (v_prod_idx % 8)
    ) LOOP
      INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, item_type)
      VALUES (v_order_id, r_prod.id, 1, r_prod.price, 'product');

      -- Insertar review verificada (Anti-Fraud verified purchase compliant)
      INSERT INTO public.product_reviews (product_id, profile_id, rating, comment, created_at)
      VALUES (
        r_prod.id,
        r_owner.id,
        CASE WHEN (v_prod_idx % 3 = 0) THEN 5 ELSE 5 END,
        v_comments[(v_prod_idx % array_length(v_comments, 1)) + 1],
        NOW() - interval '5 days'
      )
      ON CONFLICT (product_id, profile_id) DO UPDATE SET
        rating = EXCLUDED.rating,
        comment = EXCLUDED.comment;

      v_prod_idx := v_prod_idx + 1;
    END LOOP;
  END LOOP;
END $$;
