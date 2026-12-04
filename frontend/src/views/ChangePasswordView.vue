<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import AppIcon from '../components/ui/AppIcon.vue';
import { homeRouteName, useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const router = useRouter();

const currentPassword = ref('');
const newPassword = ref('');
const confirmation = ref('');
const localError = ref('');

async function submit() {
  localError.value = '';
  if (newPassword.value !== confirmation.value) {
    localError.value = 'Konfirmasi password tidak cocok.';
    return;
  }
  if (newPassword.value.length < 8) {
    localError.value = 'Password baru minimal 8 karakter.';
    return;
  }

  const success = await auth.changePassword(currentPassword.value, newPassword.value);
  if (success) {
    router.replace({ name: homeRouteName(auth.role) });
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-md px-4 py-16 sm:px-6">
    <div class="card px-6 py-8">
      <div class="mb-6 text-center">
        <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-warn-100 text-warn-500">
          <AppIcon name="lock" :size="22" />
        </div>
        <h1 class="text-lg font-bold text-navy-700">Ganti password</h1>
        <p class="mt-1 text-[12.5px] leading-relaxed text-soft">
          {{
            auth.mustChangePassword
              ? 'Anda menggunakan password sementara. Ubah sekarang untuk melanjutkan.'
              : 'Perbarui password akun Anda.'
          }}
        </p>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div>
          <label for="current" class="label">Password saat ini</label>
          <input id="current" v-model="currentPassword" type="password" class="input" required />
        </div>
        <div>
          <label for="next" class="label">Password baru</label>
          <input id="next" v-model="newPassword" type="password" class="input" minlength="8" required />
        </div>
        <div>
          <label for="confirm" class="label">Ulangi password baru</label>
          <input id="confirm" v-model="confirmation" type="password" class="input" minlength="8" required />
        </div>

        <div
          v-if="localError || auth.error"
          class="flex items-start gap-2 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
        >
          <AppIcon name="alert" :size="15" class="mt-0.5 shrink-0" />
          <span>{{ localError || auth.error }}</span>
        </div>

        <button type="submit" class="btn btn-primary w-full" :disabled="auth.loading">
          {{ auth.loading ? 'Menyimpan...' : 'Simpan password' }}
        </button>
      </form>
    </div>
  </div>
</template>
