import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [sveltekit()],
	// the scene worker loads three.js and each scene as its own chunks
	worker: { format: 'es' }
});
