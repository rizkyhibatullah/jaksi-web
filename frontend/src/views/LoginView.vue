<script setup>
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppIcon from '../components/ui/AppIcon.vue';
import { homeRouteName, useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const identifier = ref('');
const password = ref('');
const localError = ref('');

const sessionNotice = computed(() => {
  if (route.query.reason === 'idle') {
    return 'Sesi berakhir karena tidak ada aktivitas. Silakan masuk kembali.';
  }
  if (route.query.reason === 'expired' || route.query.reason === 'logout') {
    return 'Sesi Anda telah berakhir. Silakan masuk kembali.';
  }
  return '';
});

async function submit() {
  localError.value = '';
  if (!identifier.value.trim() || !password.value) {
    localError.value = 'Email/nomor HP dan password wajib diisi.';
    return;
  }

  const success = await auth.login(identifier.value.trim(), password.value);
  if (!success) {
    return;
  }

  if (auth.mustChangePassword) {
    router.replace({ name: 'changePassword' });
    return;
  }

  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : null;
  router.replace(redirect ?? { name: homeRouteName(auth.role) });
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-16 sm:px-6">
    <div class="card px-6 py-8">
      <div class="mb-6 text-center">
        <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-500">
          <AppIcon name="lock" :size="22" />
        </div>
        <h1 class="text-lg font-bold text-navy-700">Masuk ke JAKSI</h1>
        <p class="mt-1 text-[12.5px] leading-relaxed text-soft">
          Gunakan email atau nomor HP yang terdaftar sebagai nasabah, pengelola unit, atau administrator.
        </p>
      </div>

      <div
        v-if="sessionNotice"
        class="mb-4 flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-[12px] text-brand-500"
      >
        <AppIcon name="lock" :size="15" class="mt-0.5 shrink-0" />
        <span>{{ sessionNotice }}</span>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div>
          <label for="identifier" class="label">Email atau nomor HP</label>
          <input
            id="identifier"
            v-model="identifier"
            type="text"
            autocomplete="username"
            class="input"
            placeholder="nama@contoh.com atau 0812xxxxxxx"
            required
          />
        </div>
        <div>
          <label for="password" class="label">Password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            class="input"
            required
          />
        </div>

        <div
          v-if="localError || auth.error"
          class="flex items-start gap-2 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
        >
          <AppIcon name="alert" :size="15" class="mt-0.5 shrink-0" />
          <span>{{ localError || auth.error }}</span>
        </div>

        <button type="submit" class="btn btn-primary w-full" :disabled="auth.loading">
          <span
            v-if="auth.loading"
            class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
          ></span>
          <AppIcon v-else name="user" :size="16" />
          {{ auth.loading ? 'Memproses...' : 'Masuk' }}
        </button>
      </form>

      <p class="mt-5 text-center text-[12px] text-soft">
        Belum punya akun nasabah?
        <RouterLink :to="{ name: 'register' }" class="font-semibold text-brand-500 hover:underline">
          Daftar di sini
        </RouterLink>
      </p>
    </div>
  </div>
</template>
