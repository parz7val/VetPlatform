-- =========================================================================
-- VETPLATFORM - Script de Población de Datos de Prueba (Seeding Mock Data)
-- Tutores, Mascotas, Citas, Historiales Médicos (SOAP), Facturas y Reviews
-- =========================================================================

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
  r_pet    RECORD;
  r_owner  RECORD;
  r_prod   RECORD;
  v_vet_id UUID;
  v_vet_user_id UUID;
  v_service_id UUID;
  v_service_price NUMERIC(10,2);
  v_appt_id UUID;
  v_invoice_id UUID;
  v_invoice_num INT;
  v_med_rec_id UUID;
  v_rx_id UUID;
  v_order_id UUID;
  v_past_date DATE;
  v_future_date DATE;
  v_diag TEXT;
  v_treat TEXT;
  v_meds JSONB;
  v_notes TEXT;
  v_reason TEXT;
  v_idx INT := 0;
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
  -- 1. Obtener lista de IDs de perfiles de veterinarios
  SELECT array_agg(id ORDER BY email) INTO p_vets
  FROM public.profiles WHERE role = 'veterinarian';

  IF p_vets IS NULL OR array_length(p_vets, 1) = 0 THEN
    SELECT array_agg(id) INTO p_vets FROM public.profiles;
  END IF;

  -- 2. Crear usuarios auth para los 8 tutores
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[1]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[1], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'tutor.test@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Carlos Méndez"}'::jsonb, false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[2]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[2], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'maria.garcia@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"María García Gómez"}'::jsonb, false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[3]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[3], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'david.sanchez@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"David Sánchez Morales"}'::jsonb, false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[4]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[4], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'elena.ruiz@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Elena Ruiz Beltrán"}'::jsonb, false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[5]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[5], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'lucia.martinez@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Lucía Martínez Prado"}'::jsonb, false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[6]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[6], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'alejandro.torres@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Alejandro Torres Vega"}'::jsonb, false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[7]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[7], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'valentina.lopez@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Valentina López Cruz"}'::jsonb, false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u_owners[8]) THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
    VALUES (u_owners[8], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'javier.fernandez@example.com', crypt('VetPlatform2024!', gen_salt('bf')), NOW(), NOW(), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Javier Fernández Mora"}'::jsonb, false);
  END IF;

  -- 3. Upsert de Perfiles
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

  -- 4. Mascotas de los Tutores
  INSERT INTO public.pets (owner_id, name, species, breed, gender, birth_date, weight, neutered, microchip, photo_url, notes, is_active, assigned_vet_id)
  VALUES
  (p_owners[1], 'Max', 'dog', 'Golden Retriever', 'male', '2022-05-10', 28.5, true, '981098102345001',
   'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=80',
   'Sociable y muy activo. Alergia leve a la picadura de pulga.', true, p_vets[1]),
  (p_owners[1], 'Luna', 'cat', 'Siamés', 'female', '2023-08-15', 4.2, true, '981098102345002',
   'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80',
   'Esterilizada. Muy tranquila, dieta de control de bolas de pelo.', true, p_vets[1]),
  (p_owners[2], 'Thor', 'dog', 'Bulldog Francés', 'male', '2021-11-20', 13.0, true, '981098102345003',
   'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=600&q=80',
   'Sensible a golpes de calor. Requiere limpieza periódica de pliegues nasales.', true, p_vets[2]),
  (p_owners[2], 'Bella', 'cat', 'Maine Coon', 'female', '2022-02-14', 6.1, false, '981098102345004',
   'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=600&q=80',
   'Pelaje denso, cepillado diario recomendado. Buen apetito.', true, p_vets[2]),
  (p_owners[3], 'Milo', 'dog', 'Beagle', 'male', '2023-01-10', 14.5, false, '981098102345005',
   'https://images.unsplash.com/photo-1505628346881-b72b27e84530?auto=format&fit=crop&w=600&q=80',
   'Gran olfato y apetito voraz. Control estricto de peso.', true, p_vets[3]),
  (p_owners[3], 'Tambor', 'rabbit', 'Belier Enano', 'male', '2023-09-01', 2.1, true, '981098102345006',
   'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=600&q=80',
   'Alimentación basada en heno ilimitado y verduras de hoja verde.', true, p_vets[3]),
  (p_owners[4], 'Kira', 'dog', 'Pastor Alemán', 'female', '2020-07-18', 31.0, true, '981098102345007',
   'https://images.unsplash.com/photo-1589941013453-ec89f33b5455?auto=format&fit=crop&w=600&q=80',
   'Excelente guardiana. Suplemento con condroprotectores articulares.', true, p_vets[4]),
  (p_owners[4], 'Pipo', 'bird', 'Canario Timbrado', 'male', '2023-04-12', 0.03, false, '981098102345008',
   'https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?auto=format&fit=crop&w=600&q=80',
   'Canto activo. Dieta de mixtura y fruta fresca 3 veces por semana.', true, p_vets[4]),
  (p_owners[5], 'Simba', 'cat', 'British Shorthair', 'male', '2022-10-05', 5.5, true, '981098102345009',
   'https://images.unsplash.com/photo-1533738363-b7f9aef128ce?auto=format&fit=crop&w=600&q=80',
   'Carácter apacible. Vacunación y desparasitación al día.', true, p_vets[5]),
  (p_owners[5], 'Nala', 'dog', 'Border Collie', 'female', '2021-06-30', 19.2, true, '981098102345010',
   'https://images.unsplash.com/photo-1503256207526-0d5d80fa2f47?auto=format&fit=crop&w=600&q=80',
   'Mucha energía mental y física. Practica agility.', true, p_vets[5]),
  (p_owners[6], 'Rocky', 'dog', 'Schnauzer Miniatura', 'male', '2022-03-25', 7.8, true, '981098102345011',
   'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=80',
   'Revisión periódica de triglicéridos. Muy juguetón.', true, p_vets[7]),
  (p_owners[6], 'Chloe', 'cat', 'Persa', 'female', '2023-11-11', 4.0, false, '981098102345012',
   'https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80',
   'Requiere higiene ocular diaria y cepillado suave.', true, p_vets[7]),
  (p_owners[7], 'Toby', 'dog', 'Husky Siberiano', 'male', '2021-12-01', 25.4, true, '981098102345013',
   'https://images.unsplash.com/photo-1537151625747-768eb6cf92b2?auto=format&fit=crop&w=600&q=80',
   'Pelaje de doble capa. Gran resistencia física.', true, p_vets[6]),
  (p_owners[7], 'Mia', 'cat', 'Europeo Común', 'female', '2024-01-20', 3.9, true, '981098102345014',
   'https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=600&q=80',
   'Rescatada, muy cariñosa y ronroneadora.', true, p_vets[6]),
  (p_owners[8], 'Bruno', 'dog', 'Jack Russell Terrier', 'male', '2023-05-14', 6.5, true, '981098102345015',
   'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=600&q=80',
   'Muy despierto e inteligente. Limpieza dental rutinaria.', true, p_vets[10]),
  (p_owners[8], 'Lucas', 'bird', 'Loro Gris Africano', 'male', '2020-08-08', 0.45, false, '981098102345016',
   'https://images.unsplash.com/photo-1552728089-57bdde30beb3?auto=format&fit=crop&w=600&q=80',
   'Vocabulario amplio. Requiere juguetes interactivos de madera y enriquecimiento ambiental.', true, p_vets[10])
  ON CONFLICT DO NOTHING;

  -- 5. Historial Clínico para Todas las Mascotas
  FOR r_pet IN (SELECT id, owner_id, name, species, assigned_vet_id FROM public.pets WHERE is_active = true) LOOP
    v_idx := v_idx + 1;

    v_vet_id := r_pet.assigned_vet_id;
    IF v_vet_id IS NULL THEN
      SELECT id INTO v_vet_id FROM public.profiles WHERE role = 'veterinarian' LIMIT 1 OFFSET (v_idx % 10);
    END IF;

    SELECT user_id INTO v_vet_user_id FROM public.profiles WHERE id = v_vet_id;

    IF v_vet_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.pet_access WHERE pet_id = r_pet.id AND vet_id = v_vet_user_id) THEN
      INSERT INTO public.pet_access (pet_id, vet_id, is_active, permissions_level)
      VALUES (r_pet.id, v_vet_user_id, true, 'write');
    END IF;

    SELECT id, price INTO v_service_id, v_service_price
    FROM public.medical_services
    WHERE vet_id = v_vet_id
    LIMIT 1;

    IF v_service_id IS NULL THEN
      v_service_price := 45.00;
    END IF;

    v_past_date := CURRENT_DATE - (v_idx * 4 + 7);
    v_future_date := CURRENT_DATE + (v_idx * 3 + 2);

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

    -- Cita Pasada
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

    -- Factura y Pago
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

    -- Historial Médico
    v_med_rec_id := gen_random_uuid();
    INSERT INTO public.medical_records (
      id, pet_id, vet_id, visit_date, visit_type, reason, diagnosis, treatment, medications, notes, next_visit, created_at, updated_at
    ) VALUES (
      v_med_rec_id, r_pet.id, v_vet_id, v_past_date,
      CASE WHEN v_idx % 4 = 0 THEN 'vaccination' WHEN v_idx % 4 = 1 THEN 'consultation' ELSE 'checkup' END,
      v_reason, v_diag, v_treat, v_meds, v_notes, v_future_date, v_past_date::timestamptz, v_past_date::timestamptz
    );

    -- Receta
    v_rx_id := gen_random_uuid();
    INSERT INTO public.prescriptions (
      id, pet_id, vet_id, appointment_id, source_record_id, medications, diet_instructions, general_notes, created_at
    ) VALUES (
      v_rx_id, r_pet.id, v_vet_id, v_appt_id, v_med_rec_id, v_meds,
      'Mantener agua fresca siempre a libre disposición y administrar medicación junto con una toma de alimento.',
      v_notes, v_past_date::timestamptz
    );

    -- Cita Futura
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

  -- 6. Órdenes Simuladas y Reviews de Tienda
  FOR r_owner IN (SELECT id, full_name FROM public.profiles WHERE role = 'pet_owner') LOOP
    v_order_id := gen_random_uuid();
    INSERT INTO public.orders (id, owner_id, status, total_amount, payment_method, shipping_address, created_at, updated_at)
    VALUES (
      v_order_id, r_owner.id, 'completed', 73.40, 'credit_card',
      'Calle Mayor 14, 3ºB, ' || COALESCE((SELECT city FROM public.profiles WHERE id = r_owner.id), 'Madrid'),
      NOW() - interval '10 days', NOW() - interval '8 days'
    );

    FOR r_prod IN (
      SELECT id, name, price FROM public.products
      ORDER BY (CASE WHEN v_prod_idx % 2 = 0 THEN price ELSE views_count END)
      LIMIT 2 OFFSET (v_prod_idx % 8)
    ) LOOP
      INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, item_type)
      VALUES (v_order_id, r_prod.id, 1, r_prod.price, 'product');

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
