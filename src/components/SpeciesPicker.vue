<template>
  <form class="add" @submit.prevent="submit">
    <label :for="`${id}-input`">Add a Pokémon</label>
    <div class="add-row">
      <input
        :id="`${id}-input`"
        v-model="query"
        class="field"
        type="text"
        :list="`${id}-suggestions`"
        placeholder="Name or number"
        autocomplete="off"
        :aria-invalid="invalid"
        :aria-describedby="`${id}-error`"
      />
      <datalist :id="`${id}-suggestions`">
        <option v-for="species in suggestions" :key="species.id" :value="speciesName(species)" />
      </datalist>
      <button type="submit" class="button primary">Add</button>
    </div>
    <p :id="`${id}-error`" class="error" role="status">
      <template v-if="invalid">No Pokémon is called “{{ query }}”. Pick one from the suggestions.</template>
    </p>
  </form>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { filterPokedex, findExact, type Species } from '@/lib/pokedex';
import { useLanguage } from '@/lib/language';

const emit = defineEmits<{ add: [species: Species] }>();
const id = useId();
const { speciesName, translations } = useLanguage();

const query = ref('');
const invalid = ref(false);
const suggestions = computed(() =>
  query.value.trim().length < 2
    ? []
    : filterPokedex({ query: query.value, localNames: translations.value.pokemon }).slice(0, 8),
);
watch(query, () => (invalid.value = false));

const submit = () => {
  const species = findExact(query.value, translations.value.pokemon);
  invalid.value = !species;
  if (!species) return;
  query.value = '';
  emit('add', species);
};
</script>

<style scoped>
.add {
  display: grid;
  gap: 0.4rem;
}

label {
  font-weight: 500;
}

.add-row {
  display: flex;
  gap: 0.5rem;
}

.add-row input {
  flex: 1;
  min-width: 0;
}

.error {
  min-height: 1.5em;
  color: var(--red);
  font-size: 0.9rem;
}
</style>
