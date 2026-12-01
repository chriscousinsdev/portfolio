/* Renders the poster stills in src/lib/posters from the live scenes.

   node posters.mjs [scene]

   Starts the site's dev server and a headless Edge, photographs each scene on its
   own at its first moment in each shape, then stops both. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '../..');
const out = path.join(site, 'src/lib/posters');
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 5199;
const DEBUG_PORT = 9340;
const SCENES = { kickoff: '/', sanlam: '/sanlam/', about: '/about/' };
/* Shapes chosen so that cropping to fill the screen gives the live scene's framing: the
   scenes hold one framing from 3:2 outwards and another from 7:10 inwards. */
const SHAPES = { wide: [2400, 1000], mid: [1320, 1200], tall: [1008, 1440] };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(what, fn, tries = 240) {
	for (let i = 0; i < tries; i++) {
		try {
			const value = await fn();
			if (value) return value;
		} catch {
			/* not there yet */
		}
		await sleep(250);
	}
	throw new Error('timed out waiting for ' + what);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'posters-'));
const only = process.argv[2];
const server = spawn(
	process.execPath,
	[
		path.join(site, 'node_modules/vite/bin/vite.js'),
		'dev',
		'--port',
		String(PORT),
		'--strictPort',
		'--host',
		'127.0.0.1'
	],
	{ cwd: site, stdio: 'ignore' }
);
let edge;
try {
	await until('the dev server', async () => (await fetch(`http://127.0.0.1:${PORT}/`)).ok);
	edge = spawn(
		EDGE,
		[
			'--headless=new',
			'--no-first-run',
			`--user-data-dir=${path.join(tmp, 'profile')}`,
			'--ignore-gpu-blocklist',
			'--hide-scrollbars',
			`--remote-debugging-port=${DEBUG_PORT}`,
			'about:blank'
		],
		{ stdio: 'ignore' }
	);
	const target = await until('the browser', async () =>
		(await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json()).find(
			(t) => t.type === 'page'
		)
	);
	const socket = new WebSocket(target.webSocketDebuggerUrl);
	await new Promise((resolve) => (socket.onopen = resolve));
	let id = 0;
	const waiting = new Map();
	socket.onmessage = (event) => {
		const message = JSON.parse(event.data);
		if (waiting.has(message.id)) {
			waiting.get(message.id)(message.result);
			waiting.delete(message.id);
		}
	};
	const send = (method, params = {}) =>
		new Promise((resolve) => {
			waiting.set(++id, resolve);
			socket.send(JSON.stringify({ id, method, params }));
		});
	const ready = async () =>
		(
			await send('Runtime.evaluate', {
				expression: "!!document.querySelector('.scene[data-ready]')",
				returnByValue: true
			})
		).result.value;

	fs.mkdirSync(out, { recursive: true });
	for (const [scene, route] of Object.entries(SCENES)) {
		if (only && only !== scene) continue;
		for (const [shape, [width, height]] of Object.entries(SHAPES)) {
			await send('Emulation.setDeviceMetricsOverride', {
				width,
				height,
				deviceScaleFactor: 1,
				mobile: false
			});
			await send('Page.navigate', { url: 'about:blank' });
			await send('Page.navigate', { url: `http://127.0.0.1:${PORT}${route}?shot=0` });
			await until(`${scene} ${shape}`, ready);
			/* a moment for the last textures to reach the screen */
			await sleep(1500);
			const shot = await send('Page.captureScreenshot', { format: 'png' });
			const png = Buffer.from(shot.data, 'base64');
			const base = path.join(out, `${scene}-${shape}`);
			await sharp(png)
				.avif({ quality: 52, effort: 7 })
				.toFile(base + '.avif');
			await sharp(png)
				.webp({ quality: 74, effort: 6 })
				.toFile(base + '.webp');
			if (process.env.KEEP) {
				fs.writeFileSync(path.join(process.env.KEEP, `${scene}-${shape}.png`), png);
			}
			console.log(scene, shape, fs.statSync(base + '.avif').size, fs.statSync(base + '.webp').size);
		}
	}
	socket.close();
} finally {
	edge?.kill();
	server.kill();
	await sleep(800);
	fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 });
}
