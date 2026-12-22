import { ref, shallowRef, watch } from 'vue';

/** Loads the PokéAPI details of the entry a page shows, again whenever its id changes. */
export const useDetails = <T>(id: () => number, fetchDetails: (id: number) => Promise<T>) => {
  const details = shallowRef<T>();
  const error = ref(false);

  const load = async () => {
    const wanted = id();
    error.value = false;
    try {
      const loaded = await fetchDetails(wanted);
      // The visitor may have moved on to another entry in the meantime.
      if (wanted === id()) details.value = loaded;
    } catch {
      if (wanted === id()) error.value = true;
    }
  };

  watch(
    id,
    () => {
      details.value = undefined;
      load();
    },
    { immediate: true },
  );

  return { details, error, load };
};
