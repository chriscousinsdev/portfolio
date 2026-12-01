import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),

	kit: {
		// the few kilobytes of CSS go in the page itself: no stylesheet requests before first paint
		inlineStyleThreshold: 16384,
		// every page is prerendered: no fallback page, and the build fails if a route is missed
		adapter: adapter({ strict: true })
	}
};

export default config;
