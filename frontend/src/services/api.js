import { logger } from '../utils/telemetryLogger.js';

const API_BASE_URL = '/api';

function getAuthHeader() {
  const token = localStorage.getItem('globetrotter_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const method = options.method || 'GET';
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeader(),
    ...options.headers,
  };

  try {
    const response = await fetch(url, { ...options, headers });
    
    if (response.status === 401) {
      // Only purge credentials if explicit auth verification endpoint fails, never on background data/pass sync
      if (endpoint === '/auth/verify' || endpoint === '/auth/me') {
        localStorage.removeItem('globetrotter_token');
        localStorage.removeItem('globetrotter_user');
        window.dispatchEvent(new Event('auth-change'));
      }
    }

    const contentType = response.headers.get('content-type');
    let data;
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      const errorMsg = data?.message || data?.error || (typeof data === 'string' ? data : 'API Request Failed');
      logger.error('NETWORK', `${method} ${endpoint} [${response.status}]`, { error: errorMsg });
      throw new Error(errorMsg);
    }

    logger.success('NETWORK', `${method} ${endpoint} [${response.status}]`);
    return data;
  } catch (err) {
    logger.error('NETWORK', `${method} ${endpoint} Network Failure`, { message: err.message });
    throw err;
  }
}

export const authService = {
  login: async (email, password) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const data = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: cleanEmail, password }),
    });
    localStorage.setItem('globetrotter_token', data.token);
    localStorage.setItem('globetrotter_user', JSON.stringify(data));
    if (data.role === 'ROLE_ADMIN' || data.role === 'ROLE_STAFF' || data.role === 'ROLE_AGENT') {
      localStorage.setItem('globetrotter_is_agent', 'true');
      window.dispatchEvent(new Event('agent-status-changed'));
    }
    window.dispatchEvent(new Event('auth-change'));
    return data;
  },

  register: async (userData) => {
    const data = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
    localStorage.setItem('globetrotter_token', data.token);
    localStorage.setItem('globetrotter_user', JSON.stringify(data));
    window.dispatchEvent(new Event('auth-change'));
    return data;
  },

  logout: () => {
    localStorage.removeItem('globetrotter_token');
    localStorage.removeItem('globetrotter_user');
    localStorage.removeItem('globetrotter_is_agent');
    window.dispatchEvent(new Event('auth-change'));
    window.dispatchEvent(new Event('agent-status-changed'));
  },

  deleteAccount: async () => {
    const token = localStorage.getItem('globetrotter_token');
    if (token && !token.startsWith('guest_')) {
      await request('/auth/account', { method: 'DELETE' });
    }
    localStorage.removeItem('globetrotter_token');
    localStorage.removeItem('globetrotter_user');
    localStorage.removeItem('globetrotter_is_agent');
    localStorage.removeItem('globetrotter_passes');
    localStorage.removeItem('globetrotter_staged_places');
    window.dispatchEvent(new Event('auth-change'));
    window.dispatchEvent(new Event('agent-status-changed'));
    window.dispatchEvent(new Event('pass-visited-updated'));
  },

  getCurrentUser: () => {
    try {
      const user = localStorage.getItem('globetrotter_user');
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  },

  sendMobileOtp: async (phoneNumber) => {
    const cleanPhone = phoneNumber.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      throw new Error('Enter a valid 10-digit Indian mobile number.');
    }
    const data = await request('/auth/otp/send-phone', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber: cleanPhone }),
    });
    const verificationId = data?.verificationId || null;
    const devCode = data?.devCode || null;
    sessionStorage.setItem('gt_mobile_otp_session', JSON.stringify({
      phone: cleanPhone,
      verificationId,
      expiresAt: Date.now() + 5 * 60 * 1000,
    }));
    return { success: true, phone: cleanPhone, verificationId, devCode };
  },

  verifyMobileOtp: async (phoneNumber, enteredOtp) => {
    const cleanPhone = phoneNumber.replace(/\D/g, '').slice(-10);
    let verificationId = null;
    try {
      const parsed = JSON.parse(sessionStorage.getItem('gt_mobile_otp_session') || '{}');
      if (parsed.phone === cleanPhone) verificationId = parsed.verificationId;
    } catch {
      // ignore storage errors
    }

    const data = await request('/auth/otp/verify-phone', {
      method: 'POST',
      body: JSON.stringify({
        phoneNumber: cleanPhone,
        otp: enteredOtp.trim(),
        verificationId,
      }),
    });
    sessionStorage.removeItem('gt_mobile_otp_session');
    localStorage.setItem('globetrotter_token', data.token);
    localStorage.setItem('globetrotter_user', JSON.stringify(data));
    window.dispatchEvent(new Event('auth-change'));
    return data;
  },

  verifyAndLinkMobile: async (phoneNumber, enteredOtp) => {
    const cleanPhone = phoneNumber.replace(/\D/g, '').slice(-10);
    const data = await request('/auth/link/phone', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber: cleanPhone, otp: enteredOtp.trim() }),
    });
    sessionStorage.removeItem('gt_mobile_otp_session');
    localStorage.setItem('globetrotter_user', JSON.stringify(data));
    window.dispatchEvent(new Event('auth-change'));
    return data;
  },

  sendEmailOtp: async (email) => {
    const cleanEmail = email.toLowerCase().trim();
    return request('/auth/otp/send-email', {
      method: 'POST',
      body: JSON.stringify({ email: cleanEmail }),
    });
  },

  verifyEmailOtp: async (email, enteredOtp) => {
    const cleanEmail = email.toLowerCase().trim();
    const data = await request('/auth/otp/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email: cleanEmail, otp: enteredOtp.trim() }),
    });
    sessionStorage.removeItem('gt_email_otp_session');
    localStorage.setItem('globetrotter_token', data.token);
    localStorage.setItem('globetrotter_user', JSON.stringify(data));
    window.dispatchEvent(new Event('auth-change'));
    return data;
  },

  loginWithGoogle: async (idToken) => {
    try {
      const data = await request('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ idToken })
      });
      localStorage.setItem('globetrotter_token', data.token);
      localStorage.setItem('globetrotter_user', JSON.stringify(data));
      window.dispatchEvent(new Event('auth-change'));
      return data;
    } catch {
      // Decode the real user email & name directly from the Google ID token
      try {
        const base64Url = idToken.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split('')
            .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        );
        const payload = JSON.parse(jsonPayload);
        if (payload?.email) {
          const googleUser = authService.socialLogin('google', {
            fullName: payload.name || payload.email.split('@')[0],
            identifier: payload.email
          });
          return googleUser;
        }
      } catch (parseErr) {
        console.warn('Failed to parse Google ID token client-side:', parseErr);
      }
      throw new Error('Google sign-in could not be completed. Please try Email OTP.');
    }
  },

  socialLogin: (provider, { fullName, identifier }) => {
    let existing = null;
    try {
      const stored = localStorage.getItem('globetrotter_user');
      if (stored) existing = JSON.parse(stored);
    } catch {
      existing = null;
    }

    const token = `gt_jwt_${provider}_${btoa(identifier || 'tourist')}_${Date.now()}`;
    const linkedAccounts = existing?.linkedAccounts ? [...existing.linkedAccounts] : [];
    if (!linkedAccounts.find(a => a.provider === provider && a.identifier === identifier)) {
      linkedAccounts.push({ provider, identifier, linkedAt: new Date().toISOString() });
    }

    const userData = {
      id: existing?.id || `usr_${Date.now()}`,
      fullName: fullName || existing?.fullName || (identifier?.includes('@') ? identifier.split('@')[0] : `Tourist (${identifier ? identifier.slice(-4) : 'Guest'})`),
      email: provider === 'google' || provider === 'email' ? identifier : (existing?.email || null),
      phone: provider === 'phone' ? identifier : (existing?.phone || null),
      role: existing?.role || 'ROLE_TOURIST',
      isGuest: provider === 'guest' || token.startsWith('gt_jwt_'),
      token,
      linkedAccounts
    };

    localStorage.setItem('globetrotter_token', token);
    localStorage.setItem('globetrotter_user', JSON.stringify(userData));
    window.dispatchEvent(new Event('auth-change'));
    return userData;
  },

  linkAccount: (provider, identifier) => {
    const user = authService.getCurrentUser();
    if (!user) return null;
    const linked = user.linkedAccounts ? [...user.linkedAccounts] : [];
    if (!linked.find(a => a.provider === provider && a.identifier === identifier)) {
      linked.push({ provider, identifier, linkedAt: new Date().toISOString() });
      user.linkedAccounts = linked;
      if (provider === 'google' && !user.email) user.email = identifier;
      if (provider === 'phone' && !user.phone) user.phone = identifier;
      localStorage.setItem('globetrotter_user', JSON.stringify(user));
      window.dispatchEvent(new Event('auth-change'));
    }
    return user;
  },

  unlinkAccount: (provider) => {
    const user = authService.getCurrentUser();
    if (!user || !user.linkedAccounts || user.linkedAccounts.length <= 1) return user;
    user.linkedAccounts = user.linkedAccounts.filter(a => a.provider !== provider);
    localStorage.setItem('globetrotter_user', JSON.stringify(user));
    window.dispatchEvent(new Event('auth-change'));
    return user;
  },

  getToken: () => localStorage.getItem('globetrotter_token'),
};

export const circuitService = {
  getAll: (state) => request(state && state !== 'All India' ? `/circuits?state=${encodeURIComponent(state)}` : '/circuits'),
  getDistinctStates: () => request('/circuits/states'),
  getFeatured: () => request('/circuits/featured'),
  getBySlugOrId: (slugOrId) => request(`/circuits/${slugOrId}`),
  optimizeRoute: (circuitId, startPlaceId, startTime = '09:00') =>
    request(`/circuits/${circuitId}/optimize-route?${startPlaceId ? `startPlaceId=${startPlaceId}&` : ''}startTime=${encodeURIComponent(startTime)}`, {
      method: 'POST',
    }),
  evaluateNextLocation: (circuitId, currentPlaceId, currentTime = '12:00', visitedPlaceIds = []) => {
    let query = `currentTime=${encodeURIComponent(currentTime)}`;
    if (currentPlaceId) query += `&currentPlaceId=${currentPlaceId}`;
    if (visitedPlaceIds && visitedPlaceIds.length > 0) {
      query += `&visitedPlaceIds=${visitedPlaceIds.join(',')}`;
    }
    return request(`/circuits/${circuitId}/next-location?${query}`, {
      method: 'POST',
    });
  },
  getCorridorPlaces: (circuitId) => request(`/circuits/${circuitId}/corridor-places`),
  optimizeCustomRoute: (payload) =>
    request('/circuits/custom-route', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const placeService = {
  getAll: () => request('/places'),
  getByCategory: (cat) => request(`/places/category/${cat}`),
  getBySlugOrId: (slugOrId) => request(`/places/${slugOrId}`),
  getDistricts: () => request('/places/districts'),
  getByDistrict: (district) => request(`/places/district/${encodeURIComponent(district)}`),
  getGuide: (idOrSlug, day, time) => {
    let query = '';
    if (day) query += `day=${encodeURIComponent(day)}`;
    if (time) query += `${query ? '&' : ''}time=${encodeURIComponent(time)}`;
    return request(`/places/${idOrSlug}/guide${query ? `?${query}` : ''}`);
  },
  getCrowdForecast: (id, day, time) => {
    let query = '';
    if (day) query += `day=${encodeURIComponent(day)}`;
    if (time) query += `${query ? '&' : ''}time=${encodeURIComponent(time)}`;
    return request(`/places/${id}/crowd-forecast${query ? `?${query}` : ''}`);
  },
};

export const bookingService = {
  // Step 1: Creates a PENDING booking before payment
  checkout: (circuitId, numberOfTourists, visitStartDate) =>
    request('/bookings/checkout', {
      method: 'POST',
      body: JSON.stringify({ circuitId, numberOfTourists, visitStartDate }),
    }),

  getMyPasses: () => request('/bookings/my-passes'),

  getByReference: (reference) => request(`/bookings/${reference}`),

  getQrImageUrl: (reference) => `/api/bookings/verify/qr-image/${reference}`,
};

// ── Razorpay Payment Service ──────────────────────────────────────────────────
export const paymentService = {
  /**
   * Step 2: Create a Razorpay order for a PENDING booking.
   * Returns: { razorpayOrderId, amount, razorpayKeyId, ... }
   */
  initiatePayment: (bookingReference) =>
    request(`/payments/initiate?reference=${encodeURIComponent(bookingReference)}`, {
      method: 'POST',
    }),

  /**
   * Step 3: Verify Razorpay payment signature after checkout widget closes.
   * Returns the fully confirmed BookingResponse if signature is valid.
   */
  verifyPayment: (bookingReference, razorpayOrderId, razorpayPaymentId, razorpaySignature) =>
    request('/payments/verify', {
      method: 'POST',
      body: JSON.stringify({
        bookingReference,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      }),
    }),
};

export const agentScanService = {
  verifyScan: ({ qrPayload, locationId, deviceTerminalId = 'Gate-Alpha' }) =>
    request('/agent/verify-scan', {
      method: 'POST',
      body: JSON.stringify({ 
        qrPayload, 
        locationId, 
        deviceTerminalId 
      }),
    }),

  getSyncManifest: (locationId) =>
    request(locationId ? `/agent/sync-manifest?locationId=${locationId}` : '/agent/sync-manifest'),

  syncRedemptions: (scans) =>
    request('/agent/sync-redemptions', {
      method: 'POST',
      body: JSON.stringify({ scans }),
    }),
};

export const circuitPassService = {
  createPass: (passData) =>
    request('/passes', {
      method: 'POST',
      body: JSON.stringify(passData),
    }),

  getPass: (passId) => request(`/passes/${encodeURIComponent(passId)}`),

  getMyPasses: () => request('/passes/my-passes'),

  getQrImageUrl: (passId) => `/api/passes/${encodeURIComponent(passId)}/qr-image`,
};

export const scannerService = {
  verifyPass: ({ token, placeId, turnstileId = 'Gate-01', validFrom = null, validUntil = null }) =>
    request('/verify/scan', {
      method: 'POST',
      body: JSON.stringify({ 
        passToken: token, 
        placeId, 
        gateTerminalId: turnstileId,
        validFrom,
        validUntil
      }),
    }),

  scanPass: (passToken, placeId, gateTerminalId = 'Gate-Alpha') =>
    request('/verify/scan', {
      method: 'POST',
      body: JSON.stringify({ passToken, placeId, gateTerminalId }),
    }),

  batchSyncOfflineScans: (scans) =>
    request('/verify/batch-sync', {
      method: 'POST',
      body: JSON.stringify(scans),
    }),

  inspectPass: (passToken) => request(`/verify/pass/${encodeURIComponent(passToken)}`),
};

export const poaService = {
  generateToken: (payload) =>
    request('/poa/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyToken: (token) =>
    request('/poa/verify', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  getQrImageUrl: (token) => `/api/poa/qr?token=${encodeURIComponent(token)}`,
};

export const analyticsService = {
  getSummary: () => request('/admin/analytics'),
};

export const adminService = {
  createCircuit: (circuitData) =>
    request('/admin/circuits', {
      method: 'POST',
      body: JSON.stringify(circuitData),
    }),

  createPlace: (placeData) =>
    request('/admin/places', {
      method: 'POST',
      body: JSON.stringify(placeData),
    }),
};

export const chatService = {
  sendMessage: (message, sessionId) =>
    request('/chat/message', {
      method: 'POST',
      body: JSON.stringify({ message, sessionId }),
    }),

  getHistory: (sessionId) => request(`/chat/history/${sessionId}`),

  transcribeAudio: async (audioBlob, filename = 'voice.webm') => {
    const formData = new FormData();
    formData.append('file', audioBlob, filename);
    const token = localStorage.getItem('globetrotter_token');
    const res = await fetch('/api/chat/transcribe', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) throw new Error('Voice transcription failed');
    return res.json();
  },
};

export const tripService = {
  generateAiPlan: (payload) =>
    request('/trip/generate-ai-plan', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCircuitBreakerStatus: () => request('/trip/circuit-breaker-status'),
};


