import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import * as authApi from '../api/auth.js';

export function homeRouteName(role) {
  switch (role) {
    case 'nasabah':
      return 'nasabah';
    case 'unit_manager':
      return 'pengelola';
    case 'super_admin':
    case 'module_admin':
      return 'admin';
    default:
      return 'dashboard';
  }
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null);
  const checked = ref(false);
  const loading = ref(false);
  const error = ref(null);

  const admin = computed(() => user.value);
  const isAuthenticated = computed(() => user.value !== null);
  const role = computed(() => user.value?.role ?? null);
  const mustChangePassword = computed(() => user.value?.must_change_password === true);
  const isNasabah = computed(() => role.value === 'nasabah');
  const isUnitManager = computed(() => role.value === 'unit_manager');
  const isAdmin = computed(() => role.value === 'super_admin' || role.value === 'module_admin');

  function clearSession() {
    user.value = null;
  }

  async function fetchCurrentUser() {
    loading.value = true;
    error.value = null;
    try {
      const data = await authApi.getCurrentUser();
      user.value = data.user ?? data.admin ?? null;
    } catch (caught) {
      if (caught.status === 401) {
        user.value = null;
      } else {
        error.value = caught.message;
      }
    } finally {
      checked.value = true;
      loading.value = false;
    }
  }

  async function login(identifier, password) {
    loading.value = true;
    error.value = null;
    try {
      const data = await authApi.login(identifier, password);
      user.value = data.user ?? data.admin ?? null;
      checked.value = true;
      return true;
    } catch (caught) {
      error.value = caught.message;
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function register(payload) {
    loading.value = true;
    error.value = null;
    try {
      await authApi.register(payload);
      return true;
    } catch (caught) {
      error.value = caught.message;
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function changePassword(currentPassword, newPassword) {
    loading.value = true;
    error.value = null;
    try {
      await authApi.changePassword(currentPassword, newPassword);
      if (user.value) {
        user.value = { ...user.value, must_change_password: false };
      }
      return true;
    } catch (caught) {
      error.value = caught.message;
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function updateProfile(payload) {
    loading.value = true;
    error.value = null;
    try {
      const data = await authApi.updateProfile(payload);
      if (data.user) {
        user.value = data.user;
      }
      return true;
    } catch (caught) {
      error.value = caught.message;
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function logout() {
    try {
      await authApi.logout();
    } catch (caught) {
      error.value = caught.message;
    } finally {
      clearSession();
    }
  }

  return {
    user,
    admin,
    checked,
    loading,
    error,
    role,
    mustChangePassword,
    isAuthenticated,
    isNasabah,
    isUnitManager,
    isAdmin,
    fetchCurrentUser,
    fetchCurrentAdmin: fetchCurrentUser,
    login,
    register,
    changePassword,
    updateProfile,
    logout,
    clearSession,
  };
});
