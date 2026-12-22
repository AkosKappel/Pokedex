<template>
  <li class="card" :style="{ '--type': `var(--${species.types[0]})` }">
    <RouterLink :to="{ name: 'pokemon', params: { id: species.id } }" class="link" @click="morph = true">
      <PokemonArtwork
        :id="species.id"
        :alt="speciesName(species)"
        :size="200"
        class="art"
        :style="{ viewTransitionName: morph ? `pokemon-${species.id}` : undefined }"
      />
      <span class="number">{{ formatNumber(species.id) }}</span>
      <h3 class="name" :lang="lang">{{ speciesName(species) }}</h3>
    </RouterLink>
    <div class="types">
      <TypeBadge v-for="type in species.types" :key="type" :type="type" compact />
    </div>
    <p v-if="stat" class="stat">
      {{ STAT_LABELS[stat] ?? 'Total' }} <strong>{{ statOf(species, stat) }}</strong>
    </p>
    <FavoriteButton :id="species.id" :name="speciesName(species)" class="favorite" />
  </li>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import PokemonArtwork from './PokemonArtwork.vue';
import TypeBadge from './TypeBadge.vue';
import FavoriteButton from './FavoriteButton.vue';
import { formatNumber, STAT_LABELS } from '@/lib/format';
import { statOf, type Species, type StatName } from '@/lib/pokedex';
import { useLanguage } from '@/lib/language';

const { speciesName, lang } = useLanguage();

// Only the opened card takes part in the page transition, so its artwork moves into the Pokémon page.
const morph = ref(false);

/** `stat` is shown on the card when the list is sorted by it. */
defineProps<{ species: Species; stat?: StatName | 'total' }>();
</script>

<style scoped>
.card {
  position: relative;
  display: grid;
  align-content: start;
  gap: 0.6rem;
  padding: 0.75rem 0.75rem 1rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--panel);
}

.card:hover {
  border-color: color-mix(in oklab, var(--type) 70%, var(--line));
}

.link {
  display: grid;
  gap: 0.1rem;
  text-decoration: none;
}

/* The whole card is clickable; the favourite button sits above the link. */
.link::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
}

.link:focus-visible {
  outline: none;
}

.card:has(.link:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}

.art {
  margin-bottom: 0.4rem;
  padding: 0.5rem;
  border-radius: calc(var(--radius-m) - 4px);
  background: color-mix(in oklab, var(--type) 16%, var(--panel));
}

.number {
  color: var(--muted);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
}

.name {
  font-size: 1.1rem;
}

.types {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.stat {
  color: var(--muted);
  font-size: 0.9rem;
}

.stat strong {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.favorite {
  position: absolute;
  top: 0.35rem;
  right: 0.35rem;
  z-index: 1;
}
</style>
