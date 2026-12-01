import { base } from '$app/paths';
import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';

export type SceneName = 'kickoff' | 'sanlam' | 'about';

export type SceneHandle = {
	/* take the scene off the page; it is kept, paused, for the next time it is shown */
	dispose: () => void;
	setPaused: (paused: boolean) => void;
};

/* What a scene needs to know about its canvas: size in CSS pixels, pixel density,
   and whether it is worth drawing (on screen, tab showing, not paused). */
type View = { w: number; h: number; dpr: number; active: boolean };

function watch(canvas: HTMLCanvasElement) {
	const view: View = { w: 0, h: 0, dpr: window.devicePixelRatio || 1, active: true };
	let onScreen = true;
	let paused = false;
	/* a scene being prepared off the page draws at the window's size until it is ready */
	let warming = true;
	let changed: (view: View) => void = () => {};

	const update = () => {
		if (canvas.isConnected) {
			view.w = canvas.clientWidth;
			view.h = canvas.clientHeight;
			view.active = onScreen && !paused && !document.hidden;
		} else {
			if (!view.w) {
				view.w = window.innerWidth;
				view.h = window.innerHeight;
			}
			view.active = warming && !document.hidden;
		}
		changed(view);
	};
	const sizes = new ResizeObserver(update);
	sizes.observe(canvas);
	const sight = new IntersectionObserver(
		(entries) => {
			onScreen = !canvas.isConnected || entries[entries.length - 1].isIntersecting;
			update();
		},
		{ threshold: 0.01 }
	);
	sight.observe(canvas);
	document.addEventListener('visibilitychange', update);
	update();

	return {
		view,
		update,
		onChange(fn: (view: View) => void) {
			changed = fn;
		},
		setPaused(value: boolean) {
			paused = value;
			update();
		},
		setWarming(value: boolean) {
			warming = value;
			update();
		},
		stop() {
			sizes.disconnect();
			sight.disconnect();
			document.removeEventListener('visibilitychange', update);
		}
	};
}

/* A scene that has been started. It owns its canvas element, which is moved on and off
   the page as the scene is shown and put away, so a scene is only ever loaded, built and
   have its shaders compiled once per visit. */
type Running = {
	canvas: HTMLCanvasElement;
	watcher: ReturnType<typeof watch>;
	ready: boolean;
	waiting: Set<() => void>;
	used: number;
	stop: () => void;
};

const running = new Map<SceneName, Running>();
let uses = 0;

function inWorker() {
	return (
		typeof Worker === 'function' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype
	);
}

/* How many scenes are kept at once: all of them, or two on phones and small machines */
function room() {
	if (!inWorker()) return 1;
	const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
	return matchMedia('(hover: none)').matches || (memory != null && memory <= 4) ? 2 : 3;
}

function start(name: SceneName, fixedTime: number | null): Running {
	const canvas = document.createElement('canvas');
	const watcher = watch(canvas);
	const scene: Running = {
		canvas,
		watcher,
		ready: false,
		waiting: new Set(),
		used: ++uses,
		stop: () => {}
	};
	const ready = () => {
		scene.ready = true;
		watcher.setWarming(false);
		scene.waiting.forEach((fn) => fn());
		scene.waiting.clear();
	};
	/* a scene that cannot run is let go, leaving the still; it is tried again on the next visit */
	const failed = () => {
		if (running.get(name) === scene) end(name);
	};

	if (inWorker()) {
		/* the scene runs in a worker, drawing to the canvas from there, so loading and
		   rendering never hold up the page */
		const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
		const offscreen = canvas.transferControlToOffscreen();
		worker.onmessage = (event) => {
			if (event.data === 'ready') ready();
			else if (event.data === 'failed') failed();
		};
		worker.onerror = failed;
		worker.postMessage(
			{
				type: 'init',
				canvas: offscreen,
				name,
				view: { ...watcher.view },
				fixedTime,
				base,
				font: inter
			},
			[offscreen]
		);
		watcher.onChange((view) => worker.postMessage({ type: 'view', view: { ...view } }));
		scene.stop = () => worker.terminate();
	} else {
		/* browsers that cannot do that run the same code on the page */
		let stopped = false;
		scene.stop = () => (stopped = true);
		import('./load.js')
			.then(({ load }) => load(name))
			.then(([kit, build]) => {
				if (stopped) return;
				kit.K.base = base;
				const mounted = kit.mount(canvas, build, {
					view: watcher.view,
					fixedTime,
					onReady: ready
				});
				if (mounted) scene.stop = mounted.dispose;
				else failed();
			})
			.catch((error) => {
				console.error(error);
				failed();
			});
	}
	return scene;
}

function end(name: SceneName) {
	const scene = running.get(name);
	if (!scene) return;
	running.delete(name);
	scene.watcher.stop();
	scene.stop();
	scene.canvas.remove();
}

/* Make room by ending the scenes that are off the page and were shown longest ago */
function tidy(keep: SceneName) {
	const spare = [...running.entries()]
		.filter(([name, scene]) => name !== keep && !scene.canvas.isConnected)
		.sort((a, b) => a[1].used - b[1].used);
	while (running.size > room() && spare.length) end(spare.shift()![0]);
}

/* Show a scene inside `host`, starting it if this is its first time. onReady is called
   once it is drawing, straight away if it already was. */
export function showScene(
	host: HTMLElement,
	name: SceneName,
	onReady: () => void,
	fixedTime: number | null = null
): SceneHandle {
	let scene = running.get(name);
	if (!scene) {
		scene = start(name, fixedTime);
		running.set(name, scene);
	}
	const shown = scene;
	shown.used = ++uses;
	host.append(shown.canvas);
	shown.watcher.update();
	if (shown.ready) onReady();
	else shown.waiting.add(onReady);
	tidy(name);

	return {
		setPaused: shown.watcher.setPaused,
		dispose: () => {
			shown.waiting.delete(onReady);
			if (shown.canvas.parentNode === host) shown.canvas.remove();
			if (running.get(name) !== shown) return;
			shown.watcher.setPaused(false);
			if (!shown.ready || running.size > room()) end(name);
		}
	};
}

/* Whether a scene is already drawing, so it can be shown with no wait */
export function isReady(name: SceneName) {
	return running.get(name)?.ready === true;
}

/* Start a scene off the page so it is ready by the time it is wanted */
export function warmScene(name: SceneName) {
	if (!inWorker() || running.has(name) || running.size >= room()) return;
	running.set(name, start(name, null));
}
