<script setup>
import StatusPill from '../ui/StatusPill.vue';

defineProps({
  user: { type: Object, required: true },
  profile: { type: Object, required: true },
  statusMeta: { type: Object, required: true },
});
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Profil nasabah</h2>
        <p class="card-sub">Data yang tercatat pada unit pengelola.</p>
      </div>
      <StatusPill :tone="statusMeta.tone">{{ statusMeta.label }}</StatusPill>
    </div>
    <div class="card-body">
      <dl class="space-y-3 text-[12.5px]">
        <div class="flex items-start justify-between gap-3 border-b border-line pb-2.5">
          <dt class="text-soft">Nama</dt>
          <dd class="text-right font-semibold text-navy-700">{{ user.display_name }}</dd>
        </div>
        <div class="flex items-start justify-between gap-3 border-b border-line pb-2.5">
          <dt class="text-soft">Nomor HP</dt>
          <dd class="text-right font-semibold text-navy-700">{{ user.phone ?? '-' }}</dd>
        </div>
        <div class="flex items-start justify-between gap-3 border-b border-line pb-2.5">
          <dt class="text-soft">NIK</dt>
          <dd class="text-right font-semibold text-navy-700">
            {{ user.nik_last4 ? `************${user.nik_last4}` : '-' }}
          </dd>
        </div>
        <div class="flex items-start justify-between gap-3 border-b border-line pb-2.5">
          <dt class="text-soft">Unit pengelola</dt>
          <dd class="text-right font-semibold text-navy-700">
            {{ profile.unit_name ?? 'Belum ditetapkan' }}
          </dd>
        </div>
        <div class="flex items-start justify-between gap-3">
          <dt class="text-soft">Alamat</dt>
          <dd class="text-right font-semibold text-navy-700">
            {{ profile.address ?? '-' }}
            <span v-if="profile.rt || profile.rw" class="block text-[11.5px] font-normal text-soft">
              RT {{ profile.rt ?? '-' }} / RW {{ profile.rw ?? '-' }}
            </span>
          </dd>
        </div>
      </dl>
    </div>
  </div>
</template>
