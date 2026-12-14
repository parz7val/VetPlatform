import { test, expect } from '@playwright/test';

test.describe('Flujo E2E: Agendado de Cita y Videollamada', () => {
  test('Tutor puede buscar un veterinario, agendar una cita virtual, realizar checkout bypass y unirse a Jitsi', async ({ page }) => {
    // 1. Navegar a la página principal y loguearse (o registrarse si no existe cuenta test)
    await page.goto('/');
    
    // Suponemos que hay un botón de Iniciar Sesión / Ingresar
    await page.getByRole('link', { name: /Iniciar sesión|Ingresar/i }).click();
    
    // Llenar credenciales
    await page.getByLabel(/Correo|Email/i).fill('tutor.test@petfhans.com');
    await page.getByLabel(/Contraseña|Password/i).fill('Petfhans2024!');
    await page.getByRole('button', { name: /Iniciar sesión|Entrar/i }).click();

    // 2. Esperar a estar en el Dashboard de Tutor y tener el layout cargado
    await expect(page).toHaveURL(/.*\/owner\/dashboard/);

    // 3. Ir al directorio de veterinarios
    await page.getByRole('link', { name: /Directorio|Veterinarios/i }).click();
    await expect(page).toHaveURL(/.*\/owner\/directory/);

    // Seleccionar el primer veterinario disponible en los resultados
    await page.locator('.vet-card').first().click(); // Ajustar selector si es necesario

    // 4. Iniciar flujo de agendado
    await page.getByRole('button', { name: /Agendar|Reservar cita/i }).click();

    // Seleccionar Mascota
    await page.getByLabel(/Selecciona tu mascota/i).selectOption({ index: 1 });

    // Seleccionar Modalidad Virtual
    await page.getByText(/Virtual|Videollamada/i).click();

    // Seleccionar Fecha y Hora (El primer slot disponible)
    await page.locator('.date-selector .available-date').first().click();
    await page.locator('.time-slot.available').first().click();

    // Confirmar Agendado
    await page.getByRole('button', { name: /Confirmar Cita/i }).click();

    // 5. Simular Checkout (Bypass para Testers)
    await expect(page).toHaveURL(/.*\/checkout/);
    
    // Seleccionar método de pago bypass si está habilitado
    const bypassOption = page.getByRole('radio', { name: /Simular pago|Bypass/i });
    if (await bypassOption.isVisible()) {
      await bypassOption.click();
    }
    await page.getByRole('button', { name: /Pagar|Confirmar/i }).click();

    // 6. Verificar pantalla de éxito y navegar al detalle de la cita
    await expect(page.getByText(/¡Cita confirmada!|Pago exitoso/i)).toBeVisible({ timeout: 10000 });
    await page.getByRole('link', { name: /Ver detalle|Ir a mis citas/i }).click();

    // 7. Unirse a la Videollamada (Jitsi)
    // Suponiendo que estamos en /owner/appointments/[id]
    const joinButton = page.getByRole('button', { name: /Unirse a la videollamada|Ir a la sala/i });
    await expect(joinButton).toBeVisible();
    
    // Capturar la nueva pestaña si la videollamada se abre en una nueva
    const [videoPage] = await Promise.all([
      page.waitForEvent('popup'),
      joinButton.click()
    ]);

    // 8. Verificar que el iframe o contenedor de Jitsi cargue
    await videoPage.waitForLoadState();
    // Jitsi usualmente inyecta un iframe o un div con el ID #jitsi-meet-wrapper
    const jitsiContainer = videoPage.locator('#jitsi-meet-wrapper, iframe').first();
    await expect(jitsiContainer).toBeVisible({ timeout: 15000 });

    console.log('✅ Flujo de agendado y videollamada completado con éxito.');
  });
});
