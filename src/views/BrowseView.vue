<template>
  <div>
    <header class="page-header">
      <h1>{{ heading }}</h1>
      <p class="lead summary">
        <span>{{ results.length === 1 ? '1 Pokémon' : `${results.length} Pokémon` }}</span>
        <RouterLink v-if="hasFilters" :to="{ name: 'browse' }">Clear filters</RouterLink>
      </p>
    </header>

    <section class="filters" aria-label="Filters">
      <fieldset class="type-filter">
        <legend>Type <span class="hint">(pick up to two)</span></legend>
        <button
          v-for="type in TYPES"
          :key="type"
          type="button"
          class="type-toggle"
          :style="{ '--type': `var(--${type})` }"
          :aria-pressed="types.includes(type)"
          @click="toggleType(type)"
        >
          {{ titleCase(type) }}
        </button>
      </fieldset>

      <div class="selects">
        <label>
          Region
          <select
            class="field"
            :value="generation ?? ''"
            @change="update({ gen: ($event.target as HTMLSelectElement).value })"
          >
            <option value="">All regions</option>
            <option v-for="(region, index) in REGIONS" :key="region" :value="index + 1">{{ region }}</option>
          </select>
        </label>
        <label>
          Sort by
          <select class="field" :value="sort" @change="setSort(($event.target as HTMLSelectElement).value)">
            <option v-for="(label, value) in SORTS" :key="value" :value="value">{{ label }}</option>
          </select>
        </label>
      </div>

      <details :open="statsOpen">
        <summary>Minimum stats</summary>
        <div class="stats">
          <label v-for="stat in STATS" :key="stat">
            {{ STAT_LABELS[stat] }}
            <input
              class="field"
              type="number"
              inputmode="numeric"
              min="0"
              :max="MAX_STAT"
              placeholder="0"
              :value="param(stat)"
              @input="update({ [stat]: ($event.target as HTMLInputElement).value })"
            />
          </label>
        </div>
      </details>
    </section>

    <h2 class="visually-hidden">Results</h2>
    <ul v-if="visible.length" class="grid">
      <PokemonCard v-for="species in visible" :key="species.id" :species="species" :stat="sortedStat" />
    </ul>
    <StatusMessage v-else title="No Pokémon match">
      Try fewer filters, or check the spelling.
      <RouterLink :to="{ name: 'browse' }">Show all Pokémon</RouterLink>
    </StatusMessage>

    <PaginationNav :page="page" :total="totalPages" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import PokemonCard from '@/components/PokemonCard.vue';
import PaginationNav from '@/components/PaginationNav.vue';
import StatusMessage from '@/components/StatusMessage.vue';
import { filterPokedex, pageCount, paginate, REGIONS, SORTS, STATS, type Sort } from '@/lib/pokedex';
import { isTypeName, TYPES, type TypeName } from '@/lib/types';
import { MAX_STAT, STAT_LABELS, titleCase } from '@/lib/format';
import { useLanguage } from '@/lib/language';
import { useListQuery } from '@/lib/useListQuery';

const { translations } = useLanguage();

const totalPages = computed(() => pageCount(results.value.length));
const { param, page, update } = useListQuery(totalPages);

const query = computed(() => param('q').trim());
const types = computed(() => param('type').split(',').filter(isTypeName).slice(0, 2));
const generation = computed(() => {
  const value = Number(param('gen'));
  return Number.isInteger(value) && value >= 1 && value <= REGIONS.length ? value : undefined;
});
const sort = computed<Sort>(() => (Object.hasOwn(SORTS, param('sort')) ? (param('sort') as Sort) : 'number'));
const sortedStat = computed(() => (sort.value === 'number' || sort.value === 'name' ? undefined : sort.value));
const minStats = computed(() =>
  Object.fromEntries(STATS.map(stat => [stat, Number(param(stat))] as const).filter(([, value]) => value > 0)),
);
// Open for a shared link with stat filters, then up to the visitor.
const statsOpen = Object.keys(minStats.value).length > 0;

const results = computed(() =>
  filterPokedex({
    query: query.value,
    types: types.value,
    generation: generation.value,
    minStats: minStats.value,
    sort: sort.value,
    localNames: translations.value.pokemon,
  }),
);
const visible = computed(() => paginate(results.value, page.value));

const hasFilters = computed(() =>
  Boolean(
    query.value ||
    types.value.length ||
    generation.value ||
    Object.keys(minStats.value).length ||
    sort.value !== 'number',
  ),
);

const heading = computed(() => {
  if (query.value) return `Results for “${query.value}”`;
  const parts = [
    types.value.map(titleCase).join(' and '),
    'Pokémon',
    generation.value && `from ${REGIONS[generation.value - 1]}`,
  ];
  return parts.filter(Boolean).join(' ');
});

// Number order is the default, so it stays out of the URL.
const setSort = (value: string) => update({ sort: value === 'number' ? '' : value });

const toggleType = (type: TypeName) => {
  const current = types.value;
  const next = current.includes(type) ? current.filter(t => t !== type) : [...current, type].slice(-2);
  update({ type: next.join(',') });
};
</script>

<style scoped>
.summary {
  display: flex;
  gap: 1.25rem;
}

.filters {
  display: grid;
  gap: 1.25rem;
  margin-bottom: 2rem;
  padding: 1.25rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--panel);
}

.type-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 0.5rem;
  font-weight: 500;
}

.hint {
  color: var(--muted);
  font-weight: 400;
}

.type-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.25rem;
  padding: 0 0.8rem 0 0.55rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--panel);
  cursor: pointer;
}

.type-toggle::before {
  content: '';
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
  background: var(--type);
}

.type-toggle:hover {
  border-color: var(--type);
}

.type-toggle[aria-pressed='true'] {
  border-color: var(--type);
  background: color-mix(in oklab, var(--type) 30%, var(--panel));
  font-weight: 600;
}

.selects {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.selects label,
.stats label {
  display: grid;
  gap: 0.3rem;
  font-weight: 500;
}

.selects select {
  min-width: 12rem;
}

summary {
  width: fit-content;
  font-weight: 500;
  cursor: pointer;
}

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(6rem, 1fr));
  gap: 0.75rem 1rem;
  margin-top: 0.75rem;
}

.stats input {
  width: 100%;
}
</style>
