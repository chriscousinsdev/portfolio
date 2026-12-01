// @ts-nocheck
/* Runs a scene off the main thread, drawing to a canvas handed over by the page.
   Messages in: { type: 'init', canvas, name, view, fixedTime, base, font } and
   { type: 'view', view }. Messages out: 'ready' or 'failed'. */
import { load } from './load.js';

let view = null;

self.onmessage = async (event) => {
	const message = event.data;
	if (message.type === 'view') {
		if (view) Object.assign(view, message.view);
		return;
	}
	if (message.type !== 'init') return;
	view = message.view;
	try {
		if (typeof requestAnimationFrame !== 'function') throw new Error('no animation frames here');
		/* the page's web font, for text drawn on canvas textures */
		if (message.font && self.FontFace && self.fonts) {
			const face = new FontFace('Inter', `url(${message.font})`, { weight: '100 900' });
			self.fonts.add(face);
			face.load().catch(() => {});
		}
		const [kit, build] = await load(message.name);
		kit.K.base = message.base;
		const mounted = kit.mount(message.canvas, build, {
			view,
			fixedTime: message.fixedTime,
			onReady: () => self.postMessage('ready')
		});
		if (!mounted) throw new Error('no WebGL here');
	} catch (error) {
		console.error(error);
		self.postMessage('failed');
	}
};
