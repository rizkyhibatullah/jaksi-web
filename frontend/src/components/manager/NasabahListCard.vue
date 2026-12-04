<script setup>
import { reactive, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatDateTime, formatPrice } from '../../utils/format.js';

const props = defineProps({
  rows: { type: Array, default: () => [] },
  filters: { type: Object, default: () => ({ search: '', status: '' }) },
  creating: { type: Boolean, default: false },
});

const emit = defineEmits(['apply-filters', 'create', 'verify', 'change-status']);

const showCreateForm = ref(false);
const filters = reactive({
  search: props.filters.search ?? '',
  status: props.filters.status ?? '',
});
const form = reactive({
  display_name: '',
  nik: '',
  phone: '',
  email: '',
  address: '',
  rw: '',
  rt: '',
  temporary_password: '',
});

function statusLabel(status) {
  if (status === 'active') return 'Aktif';
  if (status === 'suspended') return 'Ditangguhkan';
  return 'Menunggu verifikasi';
}

function statusTone(status) {
  if (status === 'active') return 'eco';
  if (status === 'suspended') return 'danger';
  return 'warn';
}

function applyFilters() {
  emit('apply-filters', {
    search: filters.search,
    status: filters.status,
  });
}

function submitCreate() {
  emit('create', {
    display_name: form.display_name.trim(),
    nik: form.nik.trim(),
    phone: form.phone.trim(),
    email: form.email.trim() || null,
    address: form.address.trim() || null,
    rw: form.rw.trim() || null,
    rt: form.rt.trim() || null,
    temporary_password: form.temporary_password || undefined,
  });
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Data nasabah unit</h2>
        <p class="card-sub">Hanya warga pada unit RT/RW Anda yang ditampilkan.</p>
      </div>
      <button
        type="button"
        class="btn btn-primary btn-sm"
        @click="showCreateForm = !showCreateForm"
      >
        <AppIcon name="plus" :size="14" />
        Tambah nasabah
      </button>
    </div>

    <div class="card-body space-y-4">
      <form
        v-if="showCreateForm"
        class="grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2"
        @submit.prevent="submitCreate"
      >
        <div>
          <label for="m-name" class="label">Nama lengkap</label>
          <input id="m-name" v-model="form.display_name" class="input" required />
        </div>
        <div>
          <label for="m-nik" class="label">NIK</label>
          <input
            id="m-nik"
            v-model="form.nik"
            class="input"
            inputmode="numeric"
            maxlength="16"
            pattern="\d{16}"
            required
          />
        </div>
        <div>
          <label for="m-phone" class="label">Nomor HP</label>
          <input id="m-phone" v-model="form.phone" class="input" inputmode="tel" required />
        </div>
        <div>
          <label for="m-email" class="label">Email (opsional)</label>
          <input id="m-email" v-model="form.email" type="email" class="input" />
        </div>
        <div class="sm:col-span-2">
          <label for="m-address" class="label">Alamat</label>
          <input id="m-address" v-model="form.address" class="input" />
        </div>
        <div>
          <label for="m-rw" class="label">RW</label>
          <input id="m-rw" v-model="form.rw" class="input" />
        </div>
        <div>
          <label for="m-rt" class="label">RT</label>
          <input id="m-rt" v-model="form.rt" class="input" />
        </div>
        <div class="sm:col-span-2">
          <label for="m-password" class="label">Password sementara (opsional)</label>
          <input
            id="m-password"
            v-model="form.temporary_password"
            class="input"
            minlength="8"
          />
          <p class="mt-1 text-[11px] text-soft">
            Kosongkan untuk dibuat otomatis. Minimal 8 karakter.
          </p>
        </div>
        <div class="flex justify-end gap-2 sm:col-span-2">
          <button type="button" class="btn btn-secondary btn-sm" @click="showCreateForm = false">
            Batal
          </button>
          <button type="submit" class="btn btn-primary btn-sm" :disabled="creating">
            {{ creating ? 'Menyimpan...' : 'Simpan nasabah' }}
          </button>
        </div>
      </form>

      <div class="flex flex-col gap-2 sm:flex-row">
        <input
          v-model="filters.search"
          class="input sm:max-w-xs"
          placeholder="Cari nama, HP, atau 4 digit NIK"
          @keyup.enter="applyFilters"
        />
        <select v-model="filters.status" class="input sm:max-w-[180px]" @change="applyFilters">
          <option value="">Semua status</option>
          <option value="pending">Menunggu verifikasi</option>
          <option value="active">Aktif</option>
          <option value="suspended">Ditangguhkan</option>
        </select>
        <button type="button" class="btn btn-secondary btn-sm" @click="applyFilters">
          Terapkan
        </button>
      </div>

      <p v-if="rows.length === 0" class="text-[12.5px] text-soft">
        Belum ada nasabah pada unit ini.
      </p>

      <div class="space-y-3">
        <div
          v-for="row in rows"
          :key="row.id"
          class="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line p-4"
        >
          <div class="min-w-0">
            <p class="text-[13px] font-semibold text-navy-700">{{ row.display_name }}</p>
            <p class="mt-0.5 text-[11.5px] text-soft">
              {{ row.phone ?? '-' }} · NIK ************{{ row.nik_last4 ?? '----' }}
            </p>
            <p class="mt-0.5 text-[11.5px] text-soft">
              Terdaftar {{ formatDateTime(row.created_at) }} · Saldo
              {{ formatPrice(Number(row.balance ?? 0)) }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <StatusPill :tone="statusTone(row.status)">{{ statusLabel(row.status) }}</StatusPill>
            <button
              v-if="row.status === 'pending'"
              type="button"
              class="btn btn-primary btn-sm"
              @click="$emit('verify', row.id)"
            >
              Verifikasi
            </button>
            <button
              v-if="row.status === 'active'"
              type="button"
              class="btn btn-secondary btn-sm"
              @click="$emit('change-status', row.id, 'suspended')"
            >
              Tangguhkan
            </button>
            <button
              v-if="row.status === 'suspended'"
              type="button"
              class="btn btn-secondary btn-sm"
              @click="$emit('change-status', row.id, 'active')"
            >
              Aktifkan
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
