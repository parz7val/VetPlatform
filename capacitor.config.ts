import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vetplatform.app',
  appName: 'VetPlatform',
  webDir: 'out',
  server: {
    // URL de producción a la que apunta el WebView nativo
    url: 'https://example.com',
    cleartext: true,
    allowNavigation: ['example.com', '*.example.com']
  }
};

export default config;
