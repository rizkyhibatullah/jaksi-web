<script setup>
import { ref, watch } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import {
  getFacility,
  getFacilityMaterials,
  getFacilityPrices,
} from '../../api/facilities.js';
import {
  updateFacility,
  updateFacilityMaterial,
  updatePrice,
} from '../../api/admin.js';
import {
  acceptanceStatusLabel,
  formatDateTime,
  formatPrice,
  verificationStatusLabel,
} from '../../utils/format.js';

const props = defineProps({
  facilityId: { type: Number, required: true },
});

const emit = defineEmits(['close', 'session-expired', 'updated']);

const detail = ref(null);
const materials = ref([]);
const prices = ref([]);
const loading = ref(false);
const loadError = ref(null);
const saving = ref(null);
const feedback = ref(null);
const facilityStatus = ref('active');

const acceptanceOptions = ['accepted', 'rejected', 'unknown'];
const materialVerificationOptions = ['unverified', 'verified'];
const priceVerificationOptions = ['unverified_unit', 'unverified_conflict', 'verified'];

function handleError(error) {
  if (error.status === 401) {
    emit('session-expired');
    return;
  }
  const details = Array.isArray(error.details)
    ? error.details.map((detail) => `${detail.field}: ${detail.message}`).join('; ')
    : '';
  feedback.value = {
    type: 'error',
    text: details ? `${error.message} ${details}` : error.message,
  };
}

async function load() {
  loading.value = true;
  loadError.value = null;
  feedback.value = null;
  try {
    const [facility, facilityMaterials, facilityPrices] = await Promise.all([
      getFacility(props.facilityId),
      getFacilityMaterials(props.facilityId),
      getFacilityPrices(props.facilityId),
    ]);
    detail.value = facility;
    facilityStatus.value = facility.operational_status ?? 'active';
    materials.value = facilityMaterials.map((material) => ({
      ...material,
      draft_acceptance: material.acceptance_status,
      draft_verification: material.verification_status,
    }));
    prices.value = facilityPrices.map((price) => ({
      ...price,
      draft_unit: price.unit ?? '',
      draft_verification: price.verification_status,
    }));
  } catch (error) {
    if (error.status === 401) {
      emit('session-expired');
      return;
    }
    loadError.value = error.message;
  } finally {
    loading.value = false;
  }
}

async function saveFacility() {
  saving.value = 'facility';
  feedback.value = null;
  try {
    const row = await updateFacility(props.facilityId, {
      operational_status: facilityStatus.value,
    });
    detail.value = { ...detail.value, operational_status: row.operational_status };
    feedback.value = { type: 'success', text: 'Status operasional fasilitas disimpan.' };
    emit('updated');
  } catch (error) {
    handleError(error);
  } finally {
    saving.value = null;
  }
}

async function saveMaterial(material) {
  const key = `material-${material.id}`;
  saving.value = key;
  feedback.value = null;
  try {
    const row = await updateFacilityMaterial(props.facilityId, material.id, {
      acceptance_status: material.draft_acceptance,
      verification_status: material.draft_verification,
    });
    Object.assign(material, {
      acceptance_status: row.acceptance_status,
      verification_status: row.verification_status,
      verified_at: row.verified_at,
      draft_acceptance: row.acceptance_status,
      draft_verification: row.verification_status,
    });
    feedback.value = { type: 'success', text: `Data material ${material.material_name} diperbarui.` };
  } catch (error) {
    handleError(error);
  } finally {
    saving.value = null;
  }
}

async function savePrice(price) {
  const key = `price-${price.id}`;
  saving.value = key;
  feedback.value = null;
  try {
    const payload = { verification_status: price.draft_verification };
    const unit = price.draft_unit.trim();
    if (unit) {
      payload.unit = unit;
    }
    const row = await updatePrice(price.id, payload);
    Object.assign(price, {
      unit: row.unit,
      verification_status: row.verification_status,
      draft_unit: row.unit ?? '',
      draft_verification: row.verification_status,
    });
    feedback.value = { type: 'success', text: `Data harga ${price.material_name} diperbarui.` };
  } catch (error) {
    handleError(error);
  } finally {
    saving.value = null;
  }
}

watch(() => props.facilityId, load, { immediate: true });
</script>

<template>
  <section class="card mt-5">
    <div class="card-head">
      <div class="min-w-0">
        <h2 class="card-title">Verifikasi data fasilitas</h2>
        <p class="card-sub">
          <template v-if="detail">{{ detail.name }} - {{ detail.facility_code }}</template>
          <template v-else>Memuat data fasilitas...</template>
        </p>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Tutup verifikasi" @click="$emit('close')">
        <AppIcon name="close" :size="16" />
      </button>
    </div>

    <div class="card-body">
      <div v-if="loading" class="flex items-center gap-3 py-8 text-[13px] text-soft">
        <span class="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
        Memuat data verifikasi...
      </div>

      <div v-else-if="loadError" class="rounded-xl border border-danger-100 bg-danger-100/60 p-4">
        <p class="text-[12.5px] text-danger-500">{{ loadError }}</p>
        <button type="button" class="btn btn-secondary btn-sm mt-3" @click="load">Coba lagi</button>
      </div>

      <div v-else-if="detail" class="space-y-5">
        <div
          v-if="feedback"
          class="flex items-start gap-2 rounded-xl border p-3 text-[12px]"
          :class="feedback.type === 'success' ? 'border-eco-100 bg-eco-100/60 text-navy-700' : 'border-danger-100 bg-danger-100/60 text-danger-500'"
        >
          <AppIcon :name="feedback.type === 'success' ? 'check' : 'alert'" :size="15" class="mt-0.5 shrink-0" />
          <span>{{ feedback.text }}</span>
        </div>

        <div class="flex flex-wrap items-end gap-3 rounded-xl bg-canvas p-4">
          <div class="min-w-[220px]">
            <label for="facility-status" class="label">Status operasional</label>
            <select id="facility-status" v-model="facilityStatus" class="select" data-testid="facility-status">
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>
          <button type="button" class="btn btn-primary" :disabled="saving === 'facility'" @click="saveFacility">
            <span v-if="saving === 'facility'" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
            <AppIcon v-else name="check" :size="15" />
            Simpan status
          </button>
          <p class="text-[11px] leading-relaxed text-soft">
            Status operasional tidak mengubah status koordinat atau status data harga.
          </p>
        </div>

        <div class="overflow-hidden rounded-xl border border-line">
          <div class="flex items-center justify-between gap-3 border-b border-line bg-canvas px-4 py-2.5">
            <span class="text-[12px] font-semibold text-navy-700">Material diterima ({{ materials.length }})</span>
          </div>
          <div v-if="materials.length === 0" class="px-4 py-6 text-center text-[12px] text-soft">
            Fasilitas ini belum memiliki material tercatat.
          </div>
          <div v-else class="overflow-x-auto">
            <table class="data-table" data-testid="material-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Kelas</th>
                  <th>Penerimaan</th>
                  <th>Verifikasi</th>
                  <th>Waktu verifikasi</th>
                  <th class="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="material in materials" :key="material.id">
                  <td class="font-medium">{{ material.material_name }}</td>
                  <td class="text-[12px] text-soft">{{ material.waste_class_name ?? 'Belum dipetakan' }}</td>
                  <td>
                    <select v-model="material.draft_acceptance" class="select min-w-[150px]" :aria-label="`Status penerimaan ${material.material_name}`">
                      <option v-for="option in acceptanceOptions" :key="option" :value="option">
                        {{ acceptanceStatusLabel(option) }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <select v-model="material.draft_verification" class="select min-w-[140px]" :aria-label="`Status verifikasi ${material.material_name}`">
                      <option v-for="option in materialVerificationOptions" :key="option" :value="option">
                        {{ verificationStatusLabel(option) }}
                      </option>
                    </select>
                  </td>
                  <td class="text-[11.5px] text-soft">
                    {{ material.verified_at ? formatDateTime(material.verified_at) : 'Belum diverifikasi' }}
                  </td>
                  <td class="text-right">
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm"
                      :disabled="saving === `material-${material.id}`"
                      @click="saveMaterial(material)"
                    >
                      <span v-if="saving === `material-${material.id}`" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
                      Simpan
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="overflow-hidden rounded-xl border border-line">
          <div class="flex items-center justify-between gap-3 border-b border-line bg-canvas px-4 py-2.5">
            <span class="text-[12px] font-semibold text-navy-700">Harga material ({{ prices.length }})</span>
          </div>
          <div v-if="prices.length === 0" class="px-4 py-6 text-center text-[12px] text-soft">
            Fasilitas ini belum memiliki harga tercatat.
          </div>
          <div v-else class="overflow-x-auto">
            <table class="data-table" data-testid="price-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Harga</th>
                  <th>Satuan</th>
                  <th>Verifikasi</th>
                  <th class="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="price in prices" :key="price.id">
                  <td class="font-medium">{{ price.material_name }}</td>
                  <td class="whitespace-nowrap font-semibold">{{ formatPrice(Number(price.price)) }}</td>
                  <td>
                    <input
                      v-model="price.draft_unit"
                      type="text"
                      maxlength="32"
                      class="input min-w-[120px]"
                      placeholder="kg"
                      :aria-label="`Satuan harga ${price.material_name}`"
                    />
                  </td>
                  <td>
                    <select v-model="price.draft_verification" class="select min-w-[180px]" :aria-label="`Status verifikasi harga ${price.material_name}`">
                      <option v-for="option in priceVerificationOptions" :key="option" :value="option">
                        {{ verificationStatusLabel(option) }}
                      </option>
                    </select>
                  </td>
                  <td class="text-right">
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm"
                      :disabled="saving === `price-${price.id}`"
                      @click="savePrice(price)"
                    >
                      <span v-if="saving === `price-${price.id}`" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
                      Simpan
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="flex items-start gap-2 rounded-xl bg-canvas p-3.5 text-[11.5px] leading-relaxed text-soft">
          <AppIcon name="info" :size="14" class="mt-0.5 shrink-0 text-brand-500" />
          <p>
            Mengubah satuan harga terverifikasi otomatis menurunkan status verifikasi.
          </p>
        </div>

        </div>
    </div>
  </section>
</template>