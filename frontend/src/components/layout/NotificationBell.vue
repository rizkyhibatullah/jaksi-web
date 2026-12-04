<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { formatDateTime } from '../../utils/format.js';
import { useAuthStore } from '../../stores/auth.js';
import * as notificationsApi from '../../api/notifications.js';

const auth = useAuthStore();
const root = ref(null);
const open = ref(false);
const notifications = ref([]);
const unread = ref(0);
const loading = ref(false);
const error = ref(null);
const savingPreference = ref(false);
const preferenceError = ref('');

const emailEnabled = computed(() => auth.user?.email_notifications_enabled !== false);

async function load() {
  if (!auth.isAuthenticated) {
    notifications.value = [];
    unread.value = 0;
    return;
  }
  loading.value = true;
  error.value = null;
  try {
    const data = await notificationsApi.listNotifications({ limit: 10 });
    notifications.value = data.rows;
    unread.value = data.meta?.unread ?? 0;
  } catch (caught) {
    error.value = caught.message;
  } finally {
    loading.value = false;
  }
}

async function toggle() {
  open.value = !open.value;
  if (open.value) {
    await load();
  }
}

function emailStatusLabel(status) {
  if (status === 'sent') {
    return 'Email terkirim';
  }
  if (status === 'failed') {
    return 'Email gagal';
  }
  return 'Email menunggu';
}

async function toggleEmailPreference() {
  preferenceError.value = '';
  savingPreference.value = true;
  const saved = await auth.updateProfile({
    email_notifications_enabled: !emailEnabled.value,
  });
  if (!saved) {
    preferenceError.value = auth.error ?? 'Gagal menyimpan preferensi email.';
  }
  savingPreference.value = false;
}

async function markRead(notification) {
  if (notification.read_at) {
    return;
  }
  try {
    const updated = await notificationsApi.markNotificationRead(notification.id);
    notification.read_at = updated.read_at;
    unread.value = Math.max(0, unread.value - 1);
  } catch (caught) {
    error.value = caught.message;
  }
}

async function markAllRead() {
  try {
    await notificationsApi.markAllNotificationsRead();
    for (const notification of notifications.value) {
      if (!notification.read_at) {
        notification.read_at = new Date().toISOString();
      }
    }
    unread.value = 0;
  } catch (caught) {
    error.value = caught.message;
  }
}

function handleDocumentClick(event) {
  if (!root.value?.contains(event.target)) {
    open.value = false;
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
  if (auth.isAuthenticated) {
    load();
  }
});

onUnmounted(() => {
  document.removeEventListener('click', handleDocumentClick);
});
</script>

<template>
  <div v-if="auth.isAuthenticated" ref="root" class="relative shrink-0">
    <button
      type="button"
      class="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-line text-brand-500 transition hover:bg-brand-50"
      aria-label="Notifikasi"
      @click.stop="toggle"
    >
      <AppIcon name="bell" :size="17" />
      <span
        v-if="unread > 0"
        class="absolute -right-1.5 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-danger-500 px-1 text-[10px] font-bold leading-[18px] text-white"
      >
        {{ unread > 9 ? '9+' : unread }}
      </span>
    </button>

    <div
      v-if="open"
      class="absolute right-0 z-50 mt-2 w-[320px] max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-paper shadow-xl"
    >
      <div class="flex items-center justify-between border-b border-line px-4 py-3">
        <p class="text-[12.5px] font-semibold text-navy-700">Notifikasi</p>
        <div class="flex items-center gap-1">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            aria-label="Muat ulang notifikasi"
            @click="load"
          >
            <AppIcon name="reset" :size="13" />
          </button>
          <button
            v-if="unread > 0"
            type="button"
            class="btn btn-secondary btn-sm"
            @click="markAllRead"
          >
            Tandai semua
          </button>
        </div>
      </div>

      <div class="max-h-[360px] overflow-y-auto">
        <p v-if="loading" class="px-4 py-6 text-center text-[12px] text-soft">
          Memuat notifikasi...
        </p>
        <p v-else-if="error" class="px-4 py-4 text-[12px] text-danger-500">{{ error }}</p>
        <p v-else-if="notifications.length === 0" class="px-4 py-6 text-center text-[12px] text-soft">
          Belum ada notifikasi.
        </p>
        <template v-else>
          <button
            v-for="notification in notifications"
            :key="notification.id"
            type="button"
            class="flex w-full gap-3 border-b border-line px-4 py-3 text-left transition last:border-b-0 hover:bg-canvas"
            :class="notification.read_at ? 'opacity-70' : ''"
            @click="markRead(notification)"
          >
            <span
              class="mt-1.5 h-2 w-2 shrink-0 rounded-full"
              :class="notification.read_at ? 'bg-line' : 'bg-danger-500'"
            ></span>
            <span class="min-w-0">
              <span class="block text-[12px] font-semibold text-navy-700">
                {{ notification.title }}
              </span>
              <span class="mt-0.5 block text-[11.5px] leading-relaxed text-soft">
                {{ notification.body }}
              </span>
              <span class="mt-1 block text-[10.5px] text-soft">
                {{ formatDateTime(notification.created_at) }}
                <template v-if="notification.email_status">
                  · {{ emailStatusLabel(notification.email_status) }}
                </template>
              </span>
            </span>
          </button>
        </template>
      </div>

      <div class="border-t border-line px-4 py-3">
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-[11.5px] font-semibold text-navy-700">Email notifikasi</p>
            <p class="mt-0.5 text-[10.5px] leading-relaxed text-soft">
              {{
                emailEnabled
                  ? 'Aktif. Email dikirim bila alamat email tersedia dan SMTP dikonfigurasi.'
                  : 'Nonaktif. Anda tetap menerima notifikasi di aplikasi.'
              }}
            </p>
            <p v-if="preferenceError" class="mt-1 text-[10.5px] text-danger-500">
              {{ preferenceError }}
            </p>
          </div>
          <button
            type="button"
            class="btn btn-secondary btn-sm shrink-0"
            :disabled="savingPreference"
            @click="toggleEmailPreference"
          >
            {{ emailEnabled ? 'Matikan' : 'Aktifkan' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
