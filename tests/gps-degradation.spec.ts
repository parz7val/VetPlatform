import { test, expect } from '@playwright/test';

test.describe('GPS Graceful Degradation', () => {
  test('should fallback to network location and show yellow degraded badge when high-accuracy fails', async ({ page, context }) => {
    // 1. Intercept location permissions
    await context.grantPermissions(['geolocation']);

    // 2. Inject a mock geolocation object that fails on high accuracy but succeeds on low accuracy
    await page.addInitScript(() => {
      let watchCallback: PositionCallback | null = null;
      let errorCallback: PositionErrorCallback | null = null;

      const mockGeolocation = {
        watchPosition: (
          success: PositionCallback,
          error?: PositionErrorCallback,
          opts?: PositionOptions
        ) => {
          watchCallback = success;
          errorCallback = error || null;

          if (opts?.enableHighAccuracy) {
            // Simulate hardware failure (e.g., POSITION_UNAVAILABLE)
            setTimeout(() => {
              if (errorCallback) {
                errorCallback({
                  code: 2, // POSITION_UNAVAILABLE
                  message: 'High accuracy GPS not available in this environment',
                  PERMISSION_DENIED: 1,
                  POSITION_UNAVAILABLE: 2,
                  TIMEOUT: 3,
                } as unknown as GeolocationPositionError);
              }
            }, 100);
          } else {
            // Succeeds with network (low accuracy) location
            setTimeout(() => {
              if (watchCallback) {
                watchCallback({
                  coords: {
                    latitude: 40.416775,
                    longitude: -3.703790,
                    accuracy: 1000,
                    altitude: null,
                    altitudeAccuracy: null,
                    heading: null,
                    speed: null,
                    toJSON: () => {}
                  },
                  timestamp: Date.now()
                } as unknown as GeolocationPosition);
              }
            }, 100);
          }

          return 123; // mock watchId
        },
        clearWatch: () => {
          watchCallback = null;
          errorCallback = null;
        },
        getCurrentPosition: () => {}
      };

      Object.defineProperty(navigator, 'geolocation', {
        value: mockGeolocation,
        configurable: true
      });
    });

    // 3. Go to the vet dashboard where the toggle exists
    await page.goto('/vet/dashboard');

    // Wait for the toggle to be visible
    const toggle = page.locator('text=Ubicación en vivo').locator('..');
    
    // Check initial state
    await expect(page.locator('text=Desconectado')).toBeVisible();

    // Click to activate tracking
    await toggle.click();

    // The system should attempt high accuracy, fail, flip isDegraded=true, retry, and succeed
    // We expect the degraded UI badge to appear
    const degradedBadge = page.locator('text=Precisión baja (Red)');
    
    // Wait for the badge to become visible
    await expect(degradedBadge).toBeVisible({ timeout: 5000 });
    
    // It should not show the generic red error badge for 'Acceso denegado'
    const errorBadge = page.locator('text=Acceso denegado');
    await expect(errorBadge).toBeHidden();
  });
});
