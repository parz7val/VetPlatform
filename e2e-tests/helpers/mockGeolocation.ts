// This helper provides a mock for both navigator.geolocation and Capacitor BackgroundGeolocation.
export const mockGeolocationScript = `
  window._geolocationMockState = {
    mode: 'high-accuracy', // 'high-accuracy', 'network', 'disabled', 'denied'
    position: {
      coords: {
        latitude: 40.7128,
        longitude: -74.0060,
        accuracy: 10, // high accuracy by default
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now()
    }
  };

  window._setGeolocationMode = (mode) => {
    window._geolocationMockState.mode = mode;
  };

  const getMockPosition = () => {
    if (window._geolocationMockState.mode === 'network') {
      return {
        ...window._geolocationMockState.position,
        coords: {
          ...window._geolocationMockState.position.coords,
          accuracy: 1000 // poor accuracy
        }
      };
    }
    return window._geolocationMockState.position;
  };

  // Mock standard navigator.geolocation
  if (!navigator.geolocation) {
    Object.defineProperty(navigator, 'geolocation', { value: {}, configurable: true, writable: true });
  }

  navigator.geolocation.getCurrentPosition = (success, error, options) => {
    const state = window._geolocationMockState;
    if (state.mode === 'disabled' || state.mode === 'denied') {
      if (error) {
        error({
          code: state.mode === 'denied' ? 1 : 2, // PERMISSION_DENIED = 1, POSITION_UNAVAILABLE = 2
          message: state.mode === 'denied' ? 'User denied Geolocation' : 'Location unavailable',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3
        });
      }
      return;
    }

    // High accuracy requested but we only have network
    if (options && options.enableHighAccuracy && state.mode === 'network') {
      // simulate timeout for high accuracy or error
      if (error) {
        error({
          code: 3, // TIMEOUT
          message: 'Timeout waiting for high accuracy',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3
        });
      }
      return;
    }

    if (success) {
      success(getMockPosition());
    }
  };

  let watchIdCounter = 0;
  const activeWatches = {};

  navigator.geolocation.watchPosition = (success, error, options) => {
    const id = ++watchIdCounter;
    activeWatches[id] = setInterval(() => {
      const state = window._geolocationMockState;
      if (state.mode === 'disabled' || state.mode === 'denied') {
        if (error) {
          error({
            code: state.mode === 'denied' ? 1 : 2,
            message: state.mode === 'denied' ? 'User denied Geolocation' : 'Location unavailable'
          });
        }
      } else if (options && options.enableHighAccuracy && state.mode === 'network') {
        if (error) {
           error({
            code: 3, // TIMEOUT
            message: 'Timeout waiting for high accuracy',
          });
        }
      } else if (success) {
        success(getMockPosition());
      }
    }, 2000);
    return id;
  };

  navigator.geolocation.clearWatch = (id) => {
    clearInterval(activeWatches[id]);
    delete activeWatches[id];
  };

  // Mock Capacitor BackgroundGeolocation if used
  window.Capacitor = window.Capacitor || {};
  window.Capacitor.Plugins = window.Capacitor.Plugins || {};
  
  let capWatchers = {};
  let capWatcherId = 0;
  
  window.Capacitor.Plugins.BackgroundGeolocation = {
    addWatcher: async (options, callback) => {
      const id = (++capWatcherId).toString();
      capWatchers[id] = setInterval(() => {
        const state = window._geolocationMockState;
        if (state.mode === 'disabled' || state.mode === 'denied') {
          callback(null, { code: state.mode === 'denied' ? 'NOT_AUTHORIZED' : 'UNAVAILABLE' });
        } else if (options.stale && state.mode === 'network') {
          // just mock network behavior
          callback(getMockPosition(), null);
        } else {
          callback(getMockPosition(), null);
        }
      }, 2000);
      return id;
    },
    removeWatcher: async (options) => {
      clearInterval(capWatchers[options.id]);
      delete capWatchers[options.id];
    },
    checkPermissions: async () => {
       const state = window._geolocationMockState;
       return { location: state.mode === 'denied' ? 'denied' : 'granted' };
    },
    requestPermissions: async () => {
       const state = window._geolocationMockState;
       return { location: state.mode === 'denied' ? 'denied' : 'granted' };
    }
  };

  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    const [input] = args;
    if (typeof input === 'string' && input.includes('/api/vet/live-location')) {
      return {
        ok: true,
        json: async () => ({ success: true })
      };
    }
    return originalFetch(...args);
  };
`;

