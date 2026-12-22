<template>
  <dialog
    ref="dialog"
    class="editor"
    aria-labelledby="editor-heading"
    closedby="any"
    @click.self="dialog?.close()"
    @close="emit('close')"
  >
    <header class="head">
      <h2 id="editor-heading">
        Moves and ability of <span :lang="lang">{{ speciesName(species) }}</span>
      </h2>
      <ClearButton label="Close" @click="dialog?.close()" />
    </header>

    <label class="ability">
      Ability
      <select
        class="field"
        :value="ability?.id"
        @change="emit('change', { ability: Number(($event.target as HTMLSelectElement).value) })"
      >
        <option v-for="option in abilities" :key="option.id" :value="option.id">{{ abilityName(option) }}</option>
      </select>
      <span v-if="ability" class="muted">{{ ability.description }}</span>
    </label>

    <section aria-labelledby="chosen-heading" class="chosen">
      <h3 id="chosen-heading">
        Moves <span class="muted" role="status">{{ chosen.length }} of {{ MOVES_PER_MEMBER }}</span>
      </h3>
      <ul v-if="chosen.length">
        <li v-for="move in chosen" :key="move.id" :style="{ '--type': `var(--${move.type})` }">
          <span :lang="lang">{{ moveName(move) }}</span>
          <ClearButton :label="`Remove ${moveName(move)}`" @click="toggle(move)" />
        </li>
      </ul>
      <p v-else class="muted">Without moves, attack coverage uses the types of {{ speciesName(species) }}.</p>
    </section>

    <StatusMessage v-if="failed" title="The move list did not load" :retry="load">
      Check your connection and try again.
    </StatusMessage>
    <div v-else-if="!learnable" class="results" aria-busy="true">
      <p class="visually-hidden">Loading moves…</p>
      <SkeletonBlock v-for="n in 6" :key="n" height="2.6rem" />
    </div>
    <template v-else>
      <div class="filters">
        <FilterSearch v-model="query" label="Find a move" placeholder="Name" />
        <label>
          Type
          <select v-model="type" class="field">
            <option :value="undefined">All types</option>
            <option v-for="option in types" :key="option" :value="option">{{ titleCase(option) }}</option>
          </select>
        </label>
      </div>
      <ul v-if="results.length" class="results" aria-label="Moves it can learn">
        <li v-for="move in results" :key="move.id">
          <label class="move">
            <input
              type="checkbox"
              :checked="chosen.includes(move)"
              :disabled="chosen.length >= MOVES_PER_MEMBER && !chosen.includes(move)"
              @change="toggle(move)"
            />
            <span class="name" :lang="lang">{{ moveName(move) }}</span>
            <TypeBadge :type="move.type" compact />
            <span class="muted power">{{ move.power ? `Power ${move.power}` : CATEGORIES[move.category] }}</span>
          </label>
        </li>
      </ul>
      <p v-else class="muted">No move matches.</p>
    </template>
  </dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef } from 'vue';
import ClearButton from './ClearButton.vue';
import FilterSearch from './FilterSearch.vue';
import SkeletonBlock from './SkeletonBlock.vue';
import StatusMessage from './StatusMessage.vue';
import TypeBadge from './TypeBadge.vue';
import type { Ability } from '@/lib/abilities';
import { getPokemon } from '@/lib/api';
import { titleCase } from '@/lib/format';
import { useLanguage } from '@/lib/language';
import { latestLearnset } from '@/lib/learnset';
import { CATEGORIES, filterMoves, type Move } from '@/lib/moves';
import type { Species } from '@/lib/pokedex';
import { MOVES_PER_MEMBER } from '@/lib/team';
import type { Slot } from '@/lib/teamStore';
import { TYPES, type TypeName } from '@/lib/types';

const props = defineProps<{
  species: Species;
  /** What the species can have, and the one that counts. */
  abilities: Ability[];
  ability?: Ability;
  chosen: Move[];
  moveIndex: Map<number, Move>;
}>();
const emit = defineEmits<{ change: [change: Partial<Slot>]; close: [] }>();
const { speciesName, moveName, abilityName, translations, lang } = useLanguage();

const dialog = useTemplateRef('dialog');
const learnable = shallowRef<Move[]>();
const failed = ref(false);

const load = async () => {
  failed.value = false;
  try {
    const { learned } = latestLearnset((await getPokemon(props.species.id)).moves);
    const ids = [...new Set(learned.map(entry => entry.id))];
    learnable.value = ids.flatMap(id => props.moveIndex.get(id) ?? []);
  } catch {
    failed.value = true;
  }
};

onMounted(() => {
  dialog.value?.showModal();
  load();
});

const query = ref('');
const type = ref<TypeName>();
const types = computed(() => TYPES.filter(option => learnable.value?.some(move => move.type === option)));
const results = computed(() =>
  filterMoves(learnable.value ?? [], {
    query: query.value,
    type: type.value,
    sort: 'power',
    localNames: translations.value.moves,
  }),
);

const toggle = (move: Move) => {
  const next = props.chosen.includes(move)
    ? props.chosen.filter(other => other !== move)
    : [...props.chosen, move].slice(0, MOVES_PER_MEMBER);
  emit('change', { moves: next.map(({ id }) => id) });
};
</script>

<style scoped>
.editor {
  width: min(100% - 2rem, 34rem);
  max-height: min(52rem, 100dvh - 2rem);
  padding: 1.5rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--panel);
  color: var(--ink);
}

.editor[open] {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.editor::backdrop {
  background: rgb(10 15 20 / 0.55);
}

.head {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 1rem;
}

.ability,
.chosen,
.filters label {
  display: grid;
  gap: 0.3rem;
  font-weight: 500;
}

.muted {
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 400;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.chosen ul {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.chosen li {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.3rem 0.2rem 0.75rem;
  border: 1px solid color-mix(in oklab, var(--type) 60%, var(--panel));
  border-radius: 999px;
  background: color-mix(in oklab, var(--type) 18%, var(--panel));
}

.filters {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 0.75rem;
}

.filters :deep(input),
.filters select {
  width: 100%;
  min-width: 0;
}

.results {
  display: grid;
  flex: 1 1 14rem;
  align-content: start;
  gap: 0.2rem;
  min-height: 11rem;
  overflow-y: auto;
}

.move {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 2.6rem;
  padding: 0 0.5rem;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.move:hover {
  background: var(--paper);
}

.move:has(:disabled) {
  color: var(--muted);
  cursor: not-allowed;
}

.move input {
  flex: none;
  width: 1.1rem;
  height: 1.1rem;
  accent-color: var(--red);
}

.name {
  flex: 1;
}

.power {
  min-width: 4.75rem;
  text-align: right;
}
</style>
