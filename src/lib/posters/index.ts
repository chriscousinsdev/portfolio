import type { SceneName } from '$lib/scenes';

/* A still of each scene, shown at once and kept wherever the live scene is not run.
   Made by tools/scene-assets/posters.mjs as AVIF and WebP, in three shapes. A scene frames
   itself by its canvas's shape, and each still is cropped to fill the screen, so the stills
   are shaped to crop to the same framing: wide for landscape, tall for phones, mid between. */
const files = import.meta.glob<string>('./*.{avif,webp}', {
	eager: true,
	query: '?url',
	import: 'default'
});

export function poster(scene: SceneName, shape: 'wide' | 'mid' | 'tall', format: 'avif' | 'webp') {
	return files[`./${scene}-${shape}.${format}`];
}
