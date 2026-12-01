<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
	import '../app.css';

	let { children } = $props();

	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return new Promise<void>((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<svelte:head>
	<link rel="preload" as="font" type="font/woff2" href={inter} crossorigin="anonymous" />
</svelte:head>

{@render children()}
