import { createApp } from 'vue';
import '@fontsource-variable/rubik';
import './styles/main.css';
import App from './App.vue';
import router from './router';
import { installViewTransitions } from './lib/viewTransitions';

// The image cache before "images" could hold failed images. Remove it from returning browsers.
if ('caches' in window) caches.delete('artwork').catch(() => {});

installViewTransitions(router);
createApp(App).use(router).mount('#app');
