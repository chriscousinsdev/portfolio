<script lang="ts">
	import { poster } from '$lib/posters';
	import type { SceneName } from '$lib/scenes';

	/* The still of a scene, filling its container. `first` marks the one the page opens on. */
	let {
		scene,
		first = false,
		image = $bindable()
	}: { scene: SceneName; first?: boolean; image?: HTMLImageElement } = $props();
</script>

<picture>
	{#each ['avif', 'webp'] as const as format (format)}
		<source
			media="(max-aspect-ratio: 4/5)"
			srcset={poster(scene, 'tall', format)}
			type="image/{format}"
		/>
		<source
			media="(max-aspect-ratio: 7/5)"
			srcset={poster(scene, 'mid', format)}
			type="image/{format}"
		/>
	{/each}
	<source srcset={poster(scene, 'wide', 'avif')} type="image/avif" />
	<img
		bind:this={image}
		src={poster(scene, 'wide', 'webp')}
		alt=""
		draggable="false"
		fetchpriority={first ? 'high' : 'low'}
		decoding="async"
	/>
</picture>

<style>
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		object-fit: cover;
	}
</style>
