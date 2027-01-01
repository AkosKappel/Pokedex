<template>
  <div>
    <header class="page-header">
      <h1>Team builder</h1>
      <p class="lead">
        Pick up to six Pokémon and see which attack types your team handles well, and which it does not.
      </p>
    </header>

    <div class="layout">
      <section aria-labelledby="members-heading" class="members">
        <h2 id="members-heading" class="visually-hidden">Members</h2>
        <ol class="slots">
          <li v-for="(member, index) in places" :key="index" class="slot">
            <template v-if="member">
              <RouterLink
                :to="{ name: 'pokemon', params: { id: member.id } }"
                class="member"
                :style="{ '--type': `var(--${member.types[0]})` }"
              >
                <PokemonArtwork :id="member.id" alt="" :size="120" class="art" />
                <span class="name" :lang="lang">{{ speciesName(member) }}</span>
              </RouterLink>
              <span class="types">
                <TypeBadge v-for="type in member.types" :key="type" :type="type" compact />
              </span>
              <p v-if="abilityOf(index)" class="muted ability" :lang="lang">{{ abilityName(abilityOf(index)!) }}</p>
              <ul v-if="member.moves?.length" class="moves" :aria-label="`Moves of ${speciesName(member)}`">
                <li
                  v-for="move in member.moves"
                  :key="move.id"
                  :style="{ '--type': `var(--${move.type})` }"
                  :lang="lang"
                >
                  {{ moveName(move) }}
                </li>
              </ul>
              <div class="slot-actions">
                <button v-if="data" type="button" class="text-button" @click="editing = index">
                  Moves and ability<span class="visually-hidden"> of {{ speciesName(member) }}</span>
                </button>
                <button type="button" class="text-button" @click="remove(index)">
                  Remove<span class="visually-hidden"> {{ speciesName(member) }}</span>
                </button>
              </div>
            </template>
            <span v-else class="empty" aria-hidden="true">{{ index + 1 }}</span>
          </li>
        </ol>

        <SpeciesPicker v-if="team.length < TEAM_SIZE" @add="add" />

        <div v-if="team.length" class="team-actions">
          <button type="button" class="button" @click="share">Share team</button>
          <button type="button" class="button" @click="setSlots([])">Clear team</button>
          <span class="notice" role="status">{{ notice }}</span>
        </div>
      </section>

      <section v-if="team.length" aria-labelledby="analysis-heading" class="analysis">
        <h2 id="analysis-heading">Analysis</h2>
        <StatusMessage v-if="failed" title="Moves and abilities did not load" :retry="reload">
          Until they do, the analysis uses types only.
        </StatusMessage>

        <div class="block">
          <h3>Gaps</h3>
          <p v-if="!open.offence.length && !open.defence.length" class="muted">
            No gaps: your team hits every type super effectively, and every shared weakness is resisted.
          </p>
          <template v-else>
            <template v-if="open.offence.length">
              <p class="muted">No member hits these super effectively:</p>
              <ul class="chips">
                <li v-for="type in open.offence" :key="type"><TypeBadge :type="type" compact /></li>
              </ul>
            </template>
            <template v-if="open.defence.length">
              <p class="muted">Two or more members are weak to these, and nobody resists them:</p>
              <ul class="chips">
                <li v-for="type in open.defence" :key="type"><TypeBadge :type="type" compact /></li>
              </ul>
            </template>
          </template>
        </div>

        <div v-if="team.length < TEAM_SIZE && (open.offence.length || open.defence.length)" class="block">
          <h3 id="suggestions-heading">Suggestions</h3>
          <label class="generation">
            Region
            <select v-model.number="generation" class="field">
              <option :value="0">All regions</option>
              <option v-for="(region, index) in REGIONS" :key="region" :value="index + 1">{{ region }}</option>
            </select>
          </label>
          <p v-if="!picks.length" class="muted">
            No Pokémon from this region closes a gap without a new shared weakness.
          </p>
          <ul v-else class="picks" aria-labelledby="suggestions-heading">
            <li v-for="{ species, hits, resists } in picks" :key="species.id" class="pick">
              <PokemonArtwork
                :id="species.id"
                alt=""
                :size="64"
                class="pick-art"
                :style="{ '--type': `var(--${species.types[0]})` }"
              />
              <div class="pick-info">
                <RouterLink :to="{ name: 'pokemon', params: { id: species.id } }" class="name" :lang="lang">
                  {{ speciesName(species) }}
                </RouterLink>
                <span class="types">
                  <TypeBadge v-for="type in species.types" :key="type" :type="type" compact />
                </span>
                <span class="muted fills">
                  <template v-if="hits.length">Hits {{ hits.map(titleCase).join(', ') }}.</template>
                  <template v-if="resists.length"> Resists {{ resists.map(titleCase).join(', ') }}.</template>
                </span>
              </div>
              <button type="button" class="button" @click="add(species)">
                Add<span class="visually-hidden"> {{ speciesName(species) }}</span>
              </button>
            </li>
          </ul>
        </div>

        <div class="block">
          <h3>Shared weaknesses</h3>
          <p v-if="!weaknesses.length" class="muted">No attack type hits more than one member hard. Nicely balanced.</p>
          <ul v-else class="chips">
            <li v-for="row in weaknesses" :key="row.type">
              <TypeBadge :type="row.type" /> <span class="muted">{{ row.weak }} weak, {{ row.resist }} resist</span>
            </li>
          </ul>
        </div>

        <div class="block">
          <h3>Attack coverage</h3>
          <p class="muted">
            Types your members hit super effectively with their moves. Members without moves count with their own types.
          </p>
          <ul class="chips">
            <li v-for="type in reach.covered" :key="type"><TypeBadge :type="type" compact /></li>
          </ul>
        </div>

        <div class="block">
          <h3>Against each attack type</h3>
          <p class="muted">Abilities such as Levitate count, and immune members are among those that resist.</p>
          <table class="defence">
            <thead>
              <tr>
                <th scope="col">Attack type</th>
                <th scope="col">Weak</th>
                <th scope="col">Resist</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.type" :class="{ alert: row.weak >= 2 && row.weak > row.resist }">
                <th scope="row"><TypeBadge :type="row.type" compact /></th>
                <td>
                  <span class="dots" aria-hidden="true">
                    <i v-for="n in row.weak" :key="n" class="dot weak"></i>
                  </span>
                  <span class="visually-hidden">{{ row.weak }}</span>
                </td>
                <td>
                  <span class="dots" aria-hidden="true">
                    <i v-for="n in row.resist" :key="n" class="dot resist"></i>
                  </span>
                  <span class="visually-hidden">{{ row.resist }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <StatusMessage v-else title="Your team is empty">
        Add a Pokémon by name or number, or use “Add to team” on any Pokémon page.
      </StatusMessage>
    </div>

    <MemberEditor
      v-if="data && editing !== undefined && team[editing]"
      :species="team[editing]"
      :abilities="abilitiesOf(slots[editing].id)"
      :ability="abilityOf(editing)"
      :chosen="team[editing].moves ?? []"
      :move-index="data.moves"
      @change="change(editing, $event)"
      @close="editing = undefined"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import MemberEditor from '@/components/MemberEditor.vue';
import PokemonArtwork from '@/components/PokemonArtwork.vue';
import TypeBadge from '@/components/TypeBadge.vue';
import StatusMessage from '@/components/StatusMessage.vue';
import SpeciesPicker from '@/components/SpeciesPicker.vue';
import { findById, REGIONS, type Species } from '@/lib/pokedex';
import { loadAbilities, loadSpeciesAbilities, type Ability } from '@/lib/abilities';
import { loadMoves } from '@/lib/moves';
import { coverage, defence, gaps, sharedWeaknesses, suggest, TEAM_SIZE, type Member } from '@/lib/team';
import { titleCase } from '@/lib/format';
import { parseTeam, readTeam, saveTeam, teamQuery, type Slot } from '@/lib/teamStore';
import { useDataChunk } from '@/lib/useDataChunk';
import { useLanguage } from '@/lib/language';

const route = useRoute();
const router = useRouter();
const { speciesName, moveName, abilityName, lang } = useLanguage();

const byId = <T extends { id: number }>(entries: T[]) => new Map(entries.map(entry => [entry.id, entry]));
const { data, failed, reload } = useDataChunk(async () => {
  const [moves, abilities, bySpecies] = await Promise.all([loadMoves(), loadAbilities(), loadSpeciesAbilities()]);
  return { moves: byId(moves), abilities: byId(abilities), bySpecies };
});

// The URL is the source of truth, so a team can be shared; the last team is remembered for next time.
const slots = computed(() => parseTeam(route.query));
// `ownTeam` marks the history entry as the visitor's own team, in contrast to a link somebody shared.
const showOwnTeam = (next: Slot[]) => router.replace({ query: teamQuery(next), state: { ownTeam: true } });
// Also when already on this page: the menu link to it has no team in its address. And going back to
// the own team shows the saved one, which "Add to team" may have changed since.
watch(
  () => route.query,
  () => {
    if (route.name !== 'team' || (route.query.ids && !history.state?.ownTeam)) return;
    const saved = readTeam();
    if (JSON.stringify(teamQuery(saved)) !== JSON.stringify(teamQuery(slots.value))) showOwnTeam(saved);
  },
  { immediate: true },
);

const abilitiesOf = (id: number) =>
  (data.value?.bySpecies[id - 1] ?? []).flatMap(ability => data.value?.abilities.get(ability) ?? []);
const abilityOf = (index: number): Ability | undefined => {
  const options = abilitiesOf(slots.value[index].id);
  return options.find(option => option.id === slots.value[index].ability) ?? options[0];
};

const team = computed(() =>
  slots.value.map((slot, index): Member => ({
    ...(findById(slot.id) as Species),
    ability: abilityOf(index)?.name,
    moves: slot.moves.flatMap(id => data.value?.moves.get(id) ?? []),
  })),
);
const places = computed(() => Array.from({ length: TEAM_SIZE }, (_, index) => team.value[index]));
const setSlots = (next: Slot[]) => {
  saveTeam(next);
  showOwnTeam(next);
};
const remove = (index: number) => setSlots(slots.value.filter((_, i) => i !== index));
const change = (index: number, changes: Partial<Slot>) =>
  setSlots(slots.value.map((slot, i) => (i === index ? { ...slot, ...changes } : slot)));

// The same Pokémon may appear more than once, as in the games.
const add = (species: Species) => setSlots([...slots.value, { id: species.id, moves: [] }]);

/** The place whose moves and ability are open. */
const editing = ref<number>();

const rows = computed(() => defence(team.value));
const weaknesses = computed(() => sharedWeaknesses(team.value));
const reach = computed(() => coverage(team.value));
const open = computed(() => gaps(team.value));
const generation = ref(0);
const picks = computed(() => suggest(team.value, { generation: generation.value }));

const notice = ref('');
watch(slots, () => (notice.value = ''));
const share = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    notice.value = 'Link copied.';
  } catch {
    notice.value = 'Copy the address from the address bar to share this team.';
  }
};
</script>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: 2rem;
  align-items: start;
}

.slots {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
  margin: 0 0 1.5rem;
  padding: 0;
  list-style: none;
}

.slot {
  display: grid;
  align-content: start;
  gap: 0.4rem;
  min-height: 12rem;
  padding: 0.6rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--panel);
}

.slot:has(.empty) {
  place-items: center;
  border-style: dashed;
  background: transparent;
}

.empty {
  color: var(--muted);
  font-size: 2rem;
  font-weight: 700;
  opacity: 0.5;
}

.member {
  display: grid;
  gap: 0.2rem;
  text-decoration: none;
}

.art {
  border-radius: calc(var(--radius-m) - 4px);
  background: color-mix(in oklab, var(--type) 16%, var(--panel));
}

.name {
  font-weight: 600;
}

.types {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.ability,
.moves {
  font-size: 0.85rem;
}

.moves {
  display: grid;
  gap: 0.1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.moves li {
  padding-left: 0.5rem;
  border-left: 3px solid var(--type);
}

.slot-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 0.9rem;
}

.text-button {
  padding: 0.25rem 0;
  border: 0;
  background: none;
  color: var(--muted);
  font-size: 0.85rem;
  text-align: left;
  text-decoration: underline;
  cursor: pointer;
}

.team-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.notice,
.muted {
  color: var(--muted);
}

.analysis {
  display: grid;
  gap: 1.5rem;
  padding: 1.5rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--panel);
}

.block {
  display: grid;
  gap: 0.6rem;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.generation {
  display: grid;
  gap: 0.3rem;
  justify-self: start;
  font-weight: 500;
}

.picks {
  display: grid;
  gap: 0.6rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pick {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.75rem;
  align-items: center;
}

.pick-art {
  border-radius: var(--radius-s);
  background: color-mix(in oklab, var(--type) 16%, var(--paper));
}

.pick-info {
  display: grid;
  gap: 0.2rem;
}

.fills {
  font-size: 0.85rem;
}

.defence {
  border-collapse: collapse;
}

.defence th,
.defence td {
  padding: 0.3rem 1rem 0.3rem 0;
  text-align: left;
}

.defence thead th {
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: 500;
}

.defence tr.alert th {
  box-shadow: inset 3px 0 0 var(--red);
  padding-left: 0.5rem;
}

.dots {
  display: inline-flex;
  gap: 0.2rem;
  min-height: 0.7rem;
}

.dot {
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
}

.dot.weak {
  background: var(--red);
}

.dot.resist {
  background: var(--grass);
}

@media (max-width: 860px) {
  .layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .slots {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
