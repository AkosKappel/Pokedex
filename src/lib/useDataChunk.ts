import { onMounted, ref, shallowRef } from 'vue';

/**
 * Loads one of the data chunks (moves, abilities, items) once the page is mounted. It fails offline on
 * a first visit, or in a tab left open across a deploy; reloading the page is the reliable retry,
 * because browsers may keep a failed module import failed.
 */
export const useDataChunk = <T>(load: () => Promise<T>) => {
  const data = shallowRef<T>();
  const failed = ref(false);
  onMounted(() =>
    load().then(
      value => (data.value = value),
      () => (failed.value = true),
    ),
  );
  return { data, failed, reload: () => location.reload() };
};
