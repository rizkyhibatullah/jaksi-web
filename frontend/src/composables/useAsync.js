import { ref, shallowRef } from 'vue';

export function useAsync(task) {
  const data = shallowRef(null);
  const error = ref(null);
  const loading = ref(false);

  async function run(...args) {
    loading.value = true;
    error.value = null;
    try {
      const result = await task(...args);
      data.value = result;
      return result;
    } catch (caught) {
      error.value = caught;
      return null;
    } finally {
      loading.value = false;
    }
  }

  function reset() {
    data.value = null;
    error.value = null;
    loading.value = false;
  }

  return { data, error, loading, run, reset };
}
