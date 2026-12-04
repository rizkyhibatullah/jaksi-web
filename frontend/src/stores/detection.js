import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

export const useDetectionStore = defineStore('detection', () => {
  const result = ref(null);
  const sourceName = ref('');

  const detectedClasses = computed(() => {
    if (!result.value) {
      return [];
    }
    const seen = new Map();
    for (const item of result.value.items) {
      if (!seen.has(item.waste_class_id)) {
        seen.set(item.waste_class_id, {
          id: item.waste_class_id,
          class_code: item.class_code,
          display_name: item.display_name,
          category: item.category,
        });
      }
    }
    return [...seen.values()];
  });

  function setResult(value, name = '') {
    result.value = value;
    sourceName.value = name;
  }

  function clear() {
    result.value = null;
    sourceName.value = '';
  }

  return { result, sourceName, detectedClasses, setResult, clear };
});
