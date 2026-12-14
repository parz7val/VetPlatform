-- =========================================================================
-- VETPLATFORM - Script de Población de Servicios Médicos (Seeding)
-- Carga catálogo de servicios clínicos de alta fidelidad para cada veterinario
-- de manera segura sin violar restricciones de clave externa.
-- =========================================================================

DO $$
DECLARE
  v_vet RECORD;
  v_vet_count INT := 0;
BEGIN
  -- Obtener todos los perfiles de tipo veterinario o vet_admin
  FOR v_vet IN (
    SELECT id, full_name 
    FROM public.profiles 
    WHERE role IN ('veterinarian', 'vet_admin')
  ) LOOP
    v_vet_count := v_vet_count + 1;

    -- 1. Consulta Médica General
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Consulta Médica General') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Consulta Médica General', 'Revisión física exhaustiva, auscultación cardíaca y pulmonar, toma de constantes vitales y asesoramiento preventivo.', 35.00, 30, 'presencial'::public.service_modality, true, '2h');
    END IF;

    -- 2. Consulta Especializada de Control
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Consulta Especializada de Control') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Consulta Especializada de Control', 'Seguimiento especializado para pacientes crónicos (cardiópatas, renales, diabéticos o dermatológicos).', 55.00, 40, 'presencial'::public.service_modality, true, '8h');
    END IF;

    -- 3. Seguimiento Virtual (Telemedicina)
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Seguimiento Virtual (Telemedicina)') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Seguimiento Virtual (Telemedicina)', 'Consulta de control por videollamada para revisión de exámenes, comportamiento o seguimiento de tratamientos en curso.', 20.00, 15, 'videollamada'::public.service_modality, true, '2h');
    END IF;

    -- 4. Urgencia Clínica 24/7
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Urgencia Clínica 24/7') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Urgencia Clínica 24/7', 'Atención médica prioritaria ante emergencias críticas, intoxicaciones, traumas o dolor agudo.', 80.00, 60, 'ambas'::public.service_modality, true, 'never');
    END IF;

    -- 5. Esquema Vacunación Canina (Refuerzo Anual)
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Esquema Vacunación Canina (Refuerzo Anual)') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Esquema Vacunación Canina (Refuerzo Anual)', 'Aplicación de vacunas (Óctuple/Séxtuple + Antirrábica), revisión de carnet y examen clínico rápido.', 45.00, 20, 'presencial'::public.service_modality, true, '2h');
    END IF;

    -- 6. Esquema Vacunación Felina (Triple + Leucemia)
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Esquema Vacunación Felina (Triple + Leucemia)') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Esquema Vacunación Felina (Triple + Leucemia)', 'Aplicación de vacuna Triple Felina y Leucemia, desparasitación interna y examen preventivo.', 40.00, 20, 'presencial'::public.service_modality, true, '2h');
    END IF;

    -- 7. Profilaxis Dental con Ultrasonido
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Profilaxis Dental con Ultrasonido') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Profilaxis Dental con Ultrasonido', 'Limpieza bucal profunda para eliminar sarro y placa bacteriana, pulido dental y evaluación de piezas dañadas.', 120.00, 60, 'presencial'::public.service_modality, true, '24h');
    END IF;

    -- 8. Desparasitación Completa Interna/Externa
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Desparasitación Completa Interna/Externa') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Desparasitación Completa Interna/Externa', 'Aplicación de desparasitante oral y pipeta spot-on adecuada según el peso y especie del paciente.', 25.00, 15, 'presencial'::public.service_modality, true, '2h');
    END IF;

    -- 9. Curación y Sutura de Heridas Menores
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Curación y Sutura de Heridas Menores') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Curación y Sutura de Heridas Menores', 'Tratamiento higiénico de heridas, suturas cutáneas bajo anestesia local/sedación y pauta antibiótica.', 65.00, 45, 'presencial'::public.service_modality, true, '8h');
    END IF;

    -- 10. Esterilización Programada (Castración/Ovario)
    IF NOT EXISTS (SELECT 1 FROM public.medical_services WHERE vet_id = v_vet.id AND name = 'Esterilización Programada (Castración/Ovario)') THEN
      INSERT INTO public.medical_services (id, vet_id, name, description, price, duration_minutes, modality, is_active, cancellation_policy)
      VALUES (gen_random_uuid(), v_vet.id, 'Esterilización Programada (Castración/Ovario)', 'Cirugía programada bajo anestesia general inhalatoria, monitoreo multiparámetro y plan analgésico post-operatorio.', 160.00, 90, 'presencial'::public.service_modality, true, '24h');
    END IF;

    RAISE NOTICE 'Catálogo verificado/creado para el veterinario: % (ID: %)', v_vet.full_name, v_vet.id;
  END LOOP;

  RAISE NOTICE '¡Catálogo de servicios verificado y cargado exitosamente para % veterinarios!', v_vet_count;
END $$;
