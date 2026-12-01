<script lang="ts">
	import { onMount } from 'svelte';
	import Poster from '$lib/components/Poster.svelte';
	import { isReady, showScene, warmScene, type SceneHandle, type SceneName } from '$lib/scenes';

	/* `warm` names a scene to get ready in the background once this one is running */
	let {
		scene,
		paused = false,
		warm
	}: { scene: SceneName; paused?: boolean; warm?: SceneName } = $props();

	let host: HTMLDivElement;
	let image = $state<HTMLImageElement>();
	let live = $state(false);
	let bare = $state(false);
	let handle = $state.raw<SceneHandle | null>(null);

	function idle() {
		return new Promise((resolve) => {
			if ('requestIdleCallback' in window) requestIdleCallback(resolve, { timeout: 2000 });
			else setTimeout(resolve, 200);
		});
	}

	onMount(() => {
		let gone = false;
		const stir = new AbortController();
		/* ?shot=<seconds> (dev only) shows the scene alone at a fixed moment, for making posters */
		const shot = import.meta.env.DEV ? new URLSearchParams(location.search).get('shot') : null;
		if (shot != null) {
			bare = true;
			document.documentElement.classList.add('shot');
		}
		const connection = (
			navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
		).connection;
		/* the still stays for reduced motion, data saver and very slow connections */
		const still =
			shot == null &&
			(matchMedia('(prefers-reduced-motion: reduce)').matches ||
				connection?.saveData === true ||
				/(^|-)2g$/.test(connection?.effectiveType ?? ''));
		if (still) return;

		const ready = () => {
			live = true;
			/* with this scene running, the next one is prepared while nothing else is going on */
			if (warm && shot == null && !/(^|-)3g$/.test(connection?.effectiveType ?? '')) {
				const next = warm;
				/* but only for someone who is here and doing something: a visitor who never touches
				   the page is not made to download a second scene */
				const begin = () => {
					stir.abort();
					idle().then(() => !gone && warmScene(next));
				};
				for (const type of ['pointermove', 'pointerdown', 'keydown', 'scroll']) {
					window.addEventListener(type, begin, { once: true, passive: true, signal: stir.signal });
				}
			}
		};
		const show = () => {
			if (gone) return;
			handle = showScene(host, scene, ready, shot == null ? null : Number(shot));
		};

		if (shot != null || isReady(scene)) {
			/* a scene that is already running is simply put back on the page */
			show();
		} else {
			/* the still is painted first, then the page finishes loading and goes quiet
			   before any 3D is fetched */
			const painted =
				image && !image.complete
					? new Promise((resolve) => {
							image!.addEventListener('load', resolve, { once: true });
							image!.addEventListener('error', resolve, { once: true });
							setTimeout(resolve, 2000);
						})
					: Promise.resolve();
			painted
				.then(
					() =>
						new Promise((resolve) => {
							if (document.readyState === 'complete') resolve(null);
							else window.addEventListener('load', resolve, { once: true });
						})
				)
				.then(idle)
				.then(show);
		}

		return () => {
			gone = true;
			stir.abort();
			handle?.dispose();
		};
	});

	$effect(() => {
		handle?.setPaused(paused);
	});
</script>

<div
	class="scene"
	class:live={live || bare}
	data-ready={live ? '' : undefined}
	aria-hidden="true"
	bind:this={host}
>
	{#if !bare}
		<Poster {scene} first bind:image />
	{/if}
</div>

<style>
	.scene,
	.scene :global(canvas) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
	/* the canvas belongs to the scene, not this component: it is put here while shown */
	.scene :global(canvas) {
		opacity: 0;
		transition: opacity 0.45s ease;
	}
	.scene.live :global(canvas) {
		opacity: 1;
	}
</style>
