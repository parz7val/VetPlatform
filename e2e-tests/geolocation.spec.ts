import { test, expect } from '@playwright/test';
import { mockGeolocationScript } from './helpers/mockGeolocation';

test.describe('Geolocation Tracking E2E Tests', () => {
  
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(mockGeolocationScript);
  });

  test('Scenario 1: Vet starts tracking, GPS is perfect, then loses GPS signal but network remains', async ({ page }) => {
    // 1. Initial state: GPS is perfect
    await page.evaluate(() => { (window as unknown as { _setGeolocationMode: (mode: string) => void })._setGeolocationMode('high-accuracy'); });
    
    await page.goto('/test-e2e-location');
    
    const toggle = page.locator('text=Ubicación en vivo');
    await toggle.click();
    
    await expect(page.locator('text=Transmitiendo...')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=GPS Activo')).toBeVisible({ timeout: 10000 });

    // 2. Lose GPS signal but network remains
    await page.evaluate(() => { (window as unknown as { _setGeolocationMode: (mode: string) => void })._setGeolocationMode('network'); });
    
    // 3. UI should update to show lower accuracy / fallback
    await expect(page.locator('text=Precisión baja (Red)')).toBeVisible({ timeout: 15000 });
  });

  test('Scenario 2: Vet starts tracking with location permissions denied', async ({ page }) => {
    // 1. Initial state: Permissions denied
    await page.evaluate(() => { (window as unknown as { _setGeolocationMode: (mode: string) => void })._setGeolocationMode('denied'); });
    
    await page.goto('/test-e2e-location');
    
    const toggle = page.locator('text=Ubicación en vivo');
    await toggle.click();
    
    // UI should show an error message about permissions
    await expect(page.locator('text=Acceso denegado')).toBeVisible({ timeout: 10000 });
  });

  test('Scenario 3: Vet uses device with no GPS hardware, fallback to network', async ({ page }) => {
    // 1. Initial state: No GPS hardware, only network
    await page.evaluate(() => { (window as unknown as { _setGeolocationMode: (mode: string) => void })._setGeolocationMode('network'); });
    
    await page.goto('/test-e2e-location');
    
    const toggle = page.locator('text=Ubicación en vivo');
    await toggle.click();
    
    await expect(page.locator('text=Transmitiendo...')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Precisión baja (Red)')).toBeVisible({ timeout: 15000 });
  });

  test('Scenario 4: Vet loses all location services during active tracking', async ({ page }) => {
    await page.evaluate(() => { (window as unknown as { _setGeolocationMode: (mode: string) => void })._setGeolocationMode('high-accuracy'); });
    
    await page.goto('/test-e2e-location');
    
    const toggle = page.locator('text=Ubicación en vivo');
    await toggle.click();
    
    await expect(page.locator('text=GPS Activo')).toBeVisible({ timeout: 10000 });
    
    // 2. Lose all services
    await page.evaluate(() => { (window as unknown as { _setGeolocationMode: (mode: string) => void })._setGeolocationMode('disabled'); });
    
    // UI should update to show error or location lost
    await expect(page.locator('text=Ubicación no disponible temporalmente')).toBeVisible({ timeout: 15000 });
  });

  test('Scenario 5: Vet toggles location on and off rapidly under poor network conditions', async ({ page }) => {
    await page.evaluate(() => { (window as unknown as { _setGeolocationMode: (mode: string) => void })._setGeolocationMode('network'); });
    
    await page.goto('/test-e2e-location');
    
    const toggle = page.locator('div[title="Activar transmisión de ubicación en tiempo real"]');
    const stopToggle = page.locator('div[title="Detener transmisión de ubicación en tiempo real"]');
    
    // Toggle rapidly
    for (let i = 0; i < 3; i++) {
      if (await toggle.isVisible()) await toggle.click();
      await page.waitForTimeout(500); 
      if (await stopToggle.isVisible()) await stopToggle.click();
      await page.waitForTimeout(500);
    }
    
    // Should gracefully handle without crashing
    if (await toggle.isVisible()) await toggle.click();
    
    await expect(page.locator('text=Transmitiendo...')).toBeVisible({ timeout: 10000 });
  });

});
