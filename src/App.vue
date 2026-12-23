<template>
  <a class="skip-link" href="#main">Skip to content</a>
  <AppHeader />
  <main id="main" ref="main" tabindex="-1">
    <RouterView />
  </main>
  <AppFooter />
</template>

<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '@/components/AppHeader.vue';
import AppFooter from '@/components/AppFooter.vue';

const main = useTemplateRef('main');

// The clicked link is usually gone after a page change. Focus the new heading, so keyboard users continue
// from there and screen readers announce the page.
useRouter().afterEach(async (to, from, failure) => {
  if (failure || !from.matched.length || to.path === from.path) return;
  await nextTick();
  const target = main.value?.querySelector('h1') ?? main.value;
  if (!target) return;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
});
</script>

<style scoped>
.skip-link {
  position: absolute;
  left: 1rem;
  top: -4rem;
  z-index: 10;
  padding: 0.5rem 1rem;
  border-radius: var(--radius-s);
  background: var(--panel);
}

.skip-link:focus {
  top: 1rem;
}

main:focus,
main :deep(h1:focus) {
  outline: none;
}
</style>
