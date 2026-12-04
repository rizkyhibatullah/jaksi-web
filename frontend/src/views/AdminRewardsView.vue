<script setup>
import { ref } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import AdminRewardCatalogPanel from '../components/admin/AdminRewardCatalogPanel.vue';
import AdminRewardRedemptionPanel from '../components/admin/AdminRewardRedemptionPanel.vue';
import AdminPointConversionSettingsPanel from '../components/admin/AdminPointConversionSettingsPanel.vue';
import AdminPointConversionPanel from '../components/admin/AdminPointConversionPanel.vue';

const catalogPanel = ref(null);
const redemptionPanel = ref(null);
const conversionPanel = ref(null);

function handleCatalogChanged() {
  redemptionPanel.value?.load(1);
}

function handleRedemptionChanged() {
  catalogPanel.value?.load();
}

function handleSettingsChanged() {
  conversionPanel.value?.load(1);
}
</script>

<template>
  <div>
    <PageHeader
      title="Reward Nasabah"
      subtitle="Kelola katalog reward, konversi poin ke saldo, dan proses penukaran nasabah."
    />

    <div class="mb-5 flex items-start gap-3 rounded-card border border-brand-100 bg-brand-50/60 p-4">
      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper text-brand-500">
        <AppIcon name="medal" :size="18" />
      </div>
      <div>
        <p class="text-[12.5px] font-semibold text-navy-700">Penukaran dan konversi berbasis poin</p>
        <p class="mt-1 text-[12px] leading-relaxed text-soft">
          Poin berasal dari margin setoran nasabah. Penukaran reward dan konversi saldo memakai
          saldo poin yang sama; keduanya tidak dapat dipakai ganda. Konversi yang disetujui
          menambah saldo tabungan melalui ledger, sedangkan penolakan mengembalikan poin.
        </p>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-5">
      <AdminPointConversionSettingsPanel @changed="handleSettingsChanged" />
      <AdminRewardCatalogPanel ref="catalogPanel" @changed="handleCatalogChanged" />
      <AdminRewardRedemptionPanel ref="redemptionPanel" @changed="handleRedemptionChanged" />
      <AdminPointConversionPanel ref="conversionPanel" />
    </div>
  </div>
</template>
