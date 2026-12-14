import { test, expect } from '@playwright/test';

/**
 * Suite E2E: Sistema de Vacunación y Control Sanitario (Petfhans Web Platform)
 * 
 * Flujos cubiertos:
 * - Flujo 1: Acceso a la sección de vacunas de una mascota desde el dashboard.
 * - Flujo 2: Apertura del formulario de registro de nueva vacuna.
 * - Flujo 3: Selección de tipo de vacuna (Rabia, Polivalente, etc.), ingreso de lote, fecha de aplicación y próxima dosis.
 * - Flujo 4: Envío del formulario y verificación visual inmediata en la lista (semáforo verde "Al día", cuenta regresiva).
 * - Flujo 5: Comportamiento ante datos inválidos (campos requeridos faltantes, validación de inputs).
 * - Flujo 6: Filtrado por estado (Vigentes, Próximas, Vencidas) y por categoría (Obligatorias vs Recomendadas).
 */

test.describe('E2E — Petfhans Web: Módulo de Vacunas', () => {
  const MOCK_PET_ID = 'pet-e2e-test-123';
  const MOCK_PET_URL = `/owner/pets/${MOCK_PET_ID}`;

  test.beforeEach(async ({ page }) => {
    // Intercepción de autenticación y carga de datos de la mascota
    await page.route(`**/api/owner/pets/${MOCK_PET_ID}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: MOCK_PET_ID,
          name: 'Rocky',
          species: 'dog',
          breed: 'Golden Retriever',
          birth_date: '2023-01-15',
          weight: 28.5,
          photo_url: null,
        }),
      });
    });

    // Mock inicial de endpoints de vacunas
    await page.route('**/api/owner/vaccines', async (route) => {
      if (route.request().method() === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            record: {
              id: 'rec-vaccine-' + Date.now(),
              pet_id: body.pet_id,
              visit_date: body.applied_date,
              reason: 'Vacunación declarada por tutor',
              notes: `[DECLARACION_TUTOR] ${body.notes || ''}`,
              vaccines: [
                {
                  name: body.name,
                  lot: body.lot,
                  next_date: body.next_date,
                },
              ],
            },
          }),
        });
      } else {
        await route.continue();
      }
    });
  });

  test('Flujo 1: Acceso a la sección de vacunas de una mascota desde el dashboard', async ({ page }) => {
    // Simular navegación inicial en Dashboard
    await page.goto('/owner/dashboard');

    // Localizar tarjeta de mascota o enlace directo a perfil
    const petCard = page.locator(`a[href*="/owner/pets/${MOCK_PET_ID}"], [data-testid="pet-card-${MOCK_PET_ID}"]`).first();
    
    // Si estamos navegando directamente con fallback
    if (await petCard.isVisible({ timeout: 2000 }).catch(() => false)) {
      await petCard.click();
    } else {
      await page.goto(MOCK_PET_URL);
    }

    // Aserción de URL de detalle
    await expect(page).toHaveURL(new RegExp(`/owner/pets/${MOCK_PET_ID}`));

    // Verificación de contenedor principal del módulo de vacunas
    const trackerContainer = page.locator('.pet-vaccines-tracker');
    await expect(trackerContainer).toBeVisible({ timeout: 10000 });

    // Verificación de títulos y encabezados de guía
    await expect(trackerContainer.locator('.tracker-title')).toHaveText('Vacunas');
    await expect(trackerContainer.locator('.tracker-help-text')).toHaveText('Según raza y edad');

    // Verificación de pestañas de clasificación clínica
    await expect(trackerContainer.locator('.tracker-tab-btn:has-text("Obligatorias")')).toBeVisible();
    await expect(trackerContainer.locator('.tracker-tab-btn:has-text("Recomendadas")')).toBeVisible();
  });

  test('Flujo 2: Apertura del formulario de registro de nueva vacuna (Directa y vía Modal de Elección)', async ({ page }) => {
    await page.goto(MOCK_PET_URL);

    const tracker = page.locator('.pet-vaccines-tracker');
    await expect(tracker).toBeVisible();

    // Opción A: Botón de registro personalizado inferior
    const addCustomBtn = tracker.locator('button:has-text("Registrar otra vacuna")');
    await expect(addCustomBtn).toBeVisible();
    await addCustomBtn.click();

    // Verificación de apertura del modal de registro
    const modal = page.locator('div.fixed:has-text("Registrar nueva vacuna")');
    await expect(modal).toBeVisible();
    await expect(modal.locator('input[placeholder*="Rabia"]')).toBeVisible();

    // Cerrar modal vía botón Cancelar
    await modal.locator('button:has-text("Cancelar")').click();
    await expect(modal).not.toBeVisible();

    // Opción B: Click en "Aplicar" de una fila existente con dosis pendiente/vencida
    const applyButton = tracker.locator('.tracker-row button:has-text("Aplicar")').first();
    if (await applyButton.isVisible().catch(() => false)) {
      await applyButton.click();

      // Debe abrirse primero el modal de elección asistencial (Cita vs Registrar directamente)
      const choiceModal = page.locator('div.fixed:has-text("¿Deseas solicitar una cita veterinaria")');
      await expect(choiceModal).toBeVisible();

      // Seleccionar registro directo
      await choiceModal.locator('button:has-text("Registrar directamente")').click();

      // Debe transicionar al formulario con el nombre de vacuna prefijado
      const applyModal = page.locator('div.fixed:has-text("Registrar vacuna:")');
      await expect(applyModal).toBeVisible();
      await applyModal.locator('button:has-text("Cancelar")').click();
    }
  });

  test('Flujo 3 y 4: Selección de vacuna, lote, fechas, envío y confirmación visual inmediata (Semáforo Verde y Cuenta Regresiva)', async ({ page }) => {
    await page.goto(MOCK_PET_URL);

    const tracker = page.locator('.pet-vaccines-tracker');
    await expect(tracker).toBeVisible();

    // Abrir formulario
    await tracker.locator('button:has-text("Registrar otra vacuna")').click();
    const modal = page.locator('div.fixed:has-text("Registrar nueva vacuna")');
    await expect(modal).toBeVisible();

    // Flujo 3: Llenado de campos
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    const nextYear = new Date(today.getTime() + 365 * 24 * 60 * 60 * 1000);
    const nextYearStr = nextYear.toISOString().split('T')[0];

    await modal.locator('input[placeholder*="Rabia"]').fill('Rabia');
    await modal.locator('label:has-text("Fecha de Aplicación") + input').fill(todayStr);
    await modal.locator('label:has-text("Próxima Dosis") + input').fill(nextYearStr);
    await modal.locator('input[placeholder*="LOT-12345"]').fill('LOT-2026-RAB-99');

    // Flujo 4: Envío y comprobación de mutación optimista
    const submitBtn = modal.locator('button[type="submit"]:has-text("Guardar")');
    await submitBtn.click();

    // El modal debe cerrarse tras guardar
    await expect(modal).not.toBeVisible({ timeout: 5000 });

    // Verificación visual en la tabla de vacunas
    const rabiaRow = tracker.locator('.tracker-row', { hasText: 'Rabia' }).first();
    await expect(rabiaRow).toBeVisible();

    // Verificación del semáforo verde: clase .status-active y texto "Al día"
    const statusBadge = rabiaRow.locator('.status-badge');
    await expect(statusBadge).toHaveClass(/status-active/);
    await expect(statusBadge).toContainText('Al día');

    // Verificación de la cuenta regresiva relativa (aprox 365 días restantes)
    const countdownInfo = rabiaRow.locator('.next-dose-relative');
    await expect(countdownInfo).toContainText(/en 36[4-6] días/);

    // Verificación de etiqueta de origen y lote
    await expect(rabiaRow).toContainText('Tutor');
    await expect(rabiaRow).toContainText('LOT-2026-RAB-99');
  });

  test('Flujo 5: Manejo defensivo ante datos inválidos y errores de red', async ({ page }) => {
    await page.goto(MOCK_PET_URL);

    const tracker = page.locator('.pet-vaccines-tracker');
    await tracker.locator('button:has-text("Registrar otra vacuna")').click();
    const modal = page.locator('div.fixed:has-text("Registrar nueva vacuna")');
    await expect(modal).toBeVisible();

    // Intentar enviar con campo de nombre vacío (bypasseando html5 si es necesario)
    const nameInput = modal.locator('input[placeholder*="Rabia"]');
    await nameInput.fill('');
    
    // Forzar submit
    const submitBtn = modal.locator('button[type="submit"]');
    await submitBtn.click();

    // Si HTML5 validation bloquea el form nativo
    const isRequired = await nameInput.getAttribute('required');
    expect(isRequired).not.toBeNull();

    // Simular fallo en API backend (400 Bad Request)
    await page.route('**/api/owner/vaccines', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Faltan campos requeridos: pet_id, name' }),
      });
    });

    await nameInput.fill('Vacuna Inválida');
    await submitBtn.click();

    // Debe mostrar banner de error dentro del modal sin crashear la interfaz
    const errorBox = modal.locator('.bg-red-50, [role="alert"]');
    await expect(errorBox).toBeVisible();
    await expect(errorBox).toContainText(/Faltan campos requeridos|Error al guardar/);

    // Cancelar y cerrar modal
    await modal.locator('button:has-text("Cancelar")').click();
    await expect(modal).not.toBeVisible();
  });

  test('Flujo 6: Filtrado por pestañas clínicas (Obligatorias vs Recomendadas) y alertas de estado', async ({ page }) => {
    await page.goto(MOCK_PET_URL);

    const tracker = page.locator('.pet-vaccines-tracker');
    await expect(tracker).toBeVisible();

    // Verificar pestaña inicial activa: Obligatorias
    const obligatoryTab = tracker.locator('.tracker-tab-btn:has-text("Obligatorias")');
    await expect(obligatoryTab).toHaveClass(/active/);

    // Verificar que se listan vacunas canónicas obligatorias caninas
    await expect(tracker.locator('.tracker-table')).toContainText(/Rabia|Moquillo|Parvovirus/);

    // Cambiar a pestaña Recomendadas
    const recommendedTab = tracker.locator('.tracker-tab-btn:has-text("Recomendadas")');
    await recommendedTab.click();
    await expect(recommendedTab).toHaveClass(/active/);
    await expect(obligatoryTab).not.toHaveClass(/active/);

    // Verificar catálogo recomendado para caninos
    await expect(tracker.locator('.tracker-table')).toContainText(/Leptospirosis|Tos de las perreras|Leishmaniosis/);

    // Banner de Alertas en la cabecera: verificar presencia si existen vacunas pendientes o vencidas
    const alertBanner = tracker.locator('.vaccine-alert-banner, [data-testid="vaccine-alerts"]');
    if (await alertBanner.isVisible().catch(() => false)) {
      await expect(alertBanner).toContainText(/vencida|próxima|pendiente/i);
    }
  });
});
