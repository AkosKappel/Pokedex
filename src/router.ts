import { createRouter, createWebHistory, type RouteLocationNormalized } from 'vue-router';
import HomeView from '@/views/HomeView.vue';
import { findById, LAST_ID } from '@/lib/pokedex';
import { documentTitle, entryMeta, pageMeta, speciesMeta, type PageMeta } from '@/lib/pageMeta';
import { loadMoves } from '@/lib/moves';
import { loadAbilities } from '@/lib/abilities';

const PAGES = pageMeta(LAST_ID);

declare module 'vue-router' {
  interface RouteMeta extends Partial<PageMeta> {
    /** For pages of one Pokémon, move or ability: its title and description, or nothing for an unknown id. */
    describe?: (id: number) => PageMeta | undefined | Promise<PageMeta | undefined>;
  }
}

/** Address, name and meta of a page with a fixed address. */
const page = (name: keyof typeof PAGES) => {
  const { path, ...meta } = PAGES[name];
  return { path: `/${path}`, name, meta };
};

const describeEntry =
  (load: () => Promise<{ id: number; name: string; description: string }[]>) => async (id: number) => {
    const entry = (await load()).find(candidate => candidate.id === id);
    return entry && entryMeta(entry);
  };

const idProp = (route: RouteLocationNormalized) => ({ id: Number(route.params.id) });

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { ...page('home'), component: HomeView },
    { ...page('browse'), component: () => import('@/views/BrowseView.vue') },
    {
      path: '/pokemon/:id(\\d+)',
      name: 'pokemon',
      component: () => import('@/views/PokemonView.vue'),
      props: idProp,
      meta: {
        describe: id => {
          const species = findById(id);
          return species && speciesMeta(species);
        },
      },
    },
    { ...page('moves'), component: () => import('@/views/MovesView.vue') },
    {
      path: '/moves/:id(\\d+)',
      name: 'move',
      component: () => import('@/views/MoveView.vue'),
      props: idProp,
      meta: { describe: describeEntry(loadMoves) },
    },
    { ...page('abilities'), component: () => import('@/views/AbilitiesView.vue') },
    {
      path: '/abilities/:id(\\d+)',
      name: 'ability',
      component: () => import('@/views/AbilityView.vue'),
      props: idProp,
      meta: { describe: describeEntry(loadAbilities) },
    },
    { ...page('items'), component: () => import('@/views/ItemsView.vue') },
    { ...page('team'), component: () => import('@/views/TeamView.vue') },
    { ...page('favorites'), component: () => import('@/views/FavoritesView.vue') },
    { ...page('compare'), component: () => import('@/views/CompareView.vue') },
    { ...page('quiz'), component: () => import('@/views/QuizView.vue') },
    { ...page('about'), component: () => import('@/views/AboutView.vue') },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { title: 'Page not found' },
    },
  ],
  scrollBehavior: (to, from, savedPosition) => {
    if (savedPosition) return savedPosition;
    // Filter changes and dialogs (?item=) on the same page keep the scroll position.
    if (to.path === from.path && to.query.page === from.query.page) return false;
    return { top: 0 };
  },
});

// Not a beforeEnter guard: those are skipped when only the id changes, from one move to another.
router.beforeEach(async (to, from) => {
  if (!to.meta.describe) return;
  let meta: PageMeta | undefined;
  try {
    meta = await to.meta.describe(Number(to.params.id));
  } catch (error) {
    // Later navigations reload (see onError); the first page shows that its data did not load.
    if (from.matched.length) throw error;
    return;
  }
  if (!meta) return { name: 'not-found', params: { pathMatch: to.path.slice(1).split('/') }, replace: true };
  Object.assign(to.meta, meta);
});

router.afterEach(to => {
  document.title = documentTitle(to.meta.title);
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', to.meta.description ?? PAGES.home.description);
});

// A tab left open across a deploy asks for page or data chunks that no longer exist, and the
// navigation fails. Loading the page from the server brings the new build. The first navigation is
// left alone, so an offline first visit cannot reload in a loop.
router.onError((_error, to, from) => {
  if (from.matched.length) location.assign(router.resolve(to).href);
});

export default router;
