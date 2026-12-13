import { computed, ref } from 'vue';
import { getRegions } from '../api/gis.js';

export function useRegionOptions() {
  const regions = ref([]);
  const error = ref('');

  async function loadRegions() {
    error.value = '';
    try {
      regions.value = await getRegions();
    } catch (caught) {
      regions.value = [];
      error.value = caught.message;
    }
  }

  const hasRegions = computed(() => regions.value.length > 0);

  function subdistrictsFor(district) {
    const selected = regions.value.find((region) => region.district === district);
    return selected?.subdistricts ?? [];
  }

  return { regions, error, hasRegions, loadRegions, subdistrictsFor };
}
