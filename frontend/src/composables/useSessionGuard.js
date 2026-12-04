import { onBeforeUnmount, watch } from 'vue';
import { useRouter } from 'vue-router';
import { AUTH_UNAUTHORIZED_EVENT } from '../api/client.js';
import { useAuthStore } from '../stores/auth.js';

const ACTIVITY_STORAGE_KEY = 'pilahin:last-activity';
const DEFAULT_IDLE_MINUTES = 30;
const ACTIVITY_THROTTLE_MS = 5000;
const IDLE_CHECK_INTERVAL_MS = 15000;
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'];

function resolveIdleMs() {
  const configured = Number(import.meta.env.VITE_SESSION_IDLE_MINUTES ?? DEFAULT_IDLE_MINUTES);
  const minutes = Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_IDLE_MINUTES;
  return minutes * 60 * 1000;
}

function readPersistedActivity() {
  try {
    const value = Number(localStorage.getItem(ACTIVITY_STORAGE_KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function persistActivity(timestamp) {
  try {
    localStorage.setItem(ACTIVITY_STORAGE_KEY, String(timestamp));
  } catch {
    // Penyimpanan lokal tidak tersedia; batas idle tetap berlaku per tab.
  }
}

function clearPersistedActivity() {
  try {
    localStorage.removeItem(ACTIVITY_STORAGE_KEY);
  } catch {
    // Penyimpanan lokal tidak tersedia; tidak ada state bersama yang perlu dibersihkan.
  }
}

export function useSessionGuard() {
  const auth = useAuthStore();
  const router = useRouter();
  const idleMs = resolveIdleMs();

  let lastActivityAt = 0;
  let lastPersistedAt = 0;
  let timerId = null;
  let active = false;
  let ending = false;

  function isGuestRoute() {
    return router.currentRoute.value.meta?.guestOnly === true;
  }

  function redirectToLogin(reason) {
    if (isGuestRoute()) {
      return;
    }
    router.replace({ name: 'login', query: { reason } }).catch(() => {});
  }

  function recordActivity() {
    const now = Date.now();
    lastActivityAt = now;
    if (now - lastPersistedAt > ACTIVITY_THROTTLE_MS) {
      lastPersistedAt = now;
      persistActivity(now);
    }
  }

  function stop() {
    if (!active) {
      return;
    }
    for (const eventName of ACTIVITY_EVENTS) {
      window.removeEventListener(eventName, handleActivity);
    }
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    active = false;
  }

  async function endByIdle() {
    if (ending) {
      return;
    }
    ending = true;
    stop();
    clearPersistedActivity();
    try {
      await auth.logout();
    } finally {
      ending = false;
      redirectToLogin('idle');
    }
  }

  function handleIdleCheck() {
    if (!auth.isAuthenticated || ending) {
      return;
    }
    const reference = Math.max(lastActivityAt, readPersistedActivity());
    if (reference > 0 && Date.now() - reference >= idleMs) {
      endByIdle();
    }
  }

  function handleActivity() {
    if (auth.isAuthenticated) {
      recordActivity();
    }
  }

  function handleVisibilityChange() {
    if (document.visibilityState !== 'visible' || !auth.isAuthenticated) {
      return;
    }
    handleIdleCheck();
    if (auth.isAuthenticated) {
      recordActivity();
    }
  }

  function handleStorage(event) {
    if (event.key !== ACTIVITY_STORAGE_KEY) {
      return;
    }
    if (event.newValue === null) {
      handleRemoteLogout();
      return;
    }
    const shared = Number(event.newValue);
    if (Number.isFinite(shared) && shared > lastActivityAt) {
      lastActivityAt = shared;
    }
  }

  function handleRemoteLogout() {
    if (!auth.isAuthenticated) {
      return;
    }
    stop();
    auth.clearSession();
    redirectToLogin('logout');
  }

  function handleUnauthorized() {
    if (!auth.isAuthenticated) {
      return;
    }
    stop();
    clearPersistedActivity();
    auth.clearSession();
    redirectToLogin('expired');
  }

  function start() {
    if (active) {
      return;
    }
    active = true;
    recordActivity();
    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, handleActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('storage', handleStorage);
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    timerId = window.setInterval(handleIdleCheck, IDLE_CHECK_INTERVAL_MS);
  }

  watch(
    auth.isAuthenticated,
    (isAuthenticated) => {
      if (isAuthenticated) {
        start();
      } else {
        stop();
      }
    },
    { immediate: true },
  );

  onBeforeUnmount(stop);
}
