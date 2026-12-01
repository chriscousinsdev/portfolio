// @ts-nocheck
/* About scene: the retro computer from the old home page, rebuilt in 3D on a
   desk at night. Everything is made from simple shapes here, no model files. */
import * as T from 'three';
import { RoomEnvironment } from './room.js';
import { K } from './kit.js';

var SALMON = 0xd98c73;
var SALMON_DARK = 0x9a5646;
var CREAM = 0xefd9b0;
var AMBER = 0xf0b040;
var KEY = 0xb58e72;
var KEY_PINK = 0xd9726b;
var PHRASES = ['solving problems;', 'identifying solutions;', 'fixing bugs;'];
var SW = 512;
var SH = 384;

/* what the typewriter line shows at time t: types, holds, deletes, moves on */
var TYPE = 0.11;
var DEL = 0.05;
var HOLD = 3.2;
var GAP = 0.5;
var LOOP = 0;
for (var p = 0; p < PHRASES.length; p++) LOOP += PHRASES[p].length * (TYPE + DEL) + HOLD + GAP;
function typed(t) {
	t = ((t % LOOP) + LOOP) % LOOP;
	for (var i = 0; i < PHRASES.length; i++) {
		var s = PHRASES[i];
		var a = s.length * TYPE;
		var b = s.length * DEL;
		if (t < a) return s.slice(0, Math.floor(t / TYPE) + 1);
		t -= a;
		if (t < HOLD) return s;
		t -= HOLD;
		if (t < b) return s.slice(0, s.length - Math.floor(t / DEL) - 1);
		t -= b;
		if (t < GAP) return '';
		t -= GAP;
	}
	return '';
}

function roundRect(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
}

/* The mark from the original image: a pink loop whose tail crosses over into the top of a
	cream loop, with the cream loop's lower half starting again just clear of the crossing. */
var logo = null;
function mark() {
	if (logo) return logo;
	logo = K.canvas();
	logo.width = 1024;
	logo.height = 640;
	var x = logo.getContext('2d');
	var L = [300, 306];
	var R = [705, 306];
	var r = 178;
	var w = 96;
	var gap = 15;
	var tl = Math.PI / 2 - Math.asin((2 * r) / (R[0] - L[0]));
	var ink = x.createLinearGradient(432, 0, 572, 0);
	ink.addColorStop(0, '#e58baa');
	ink.addColorStop(1, '#f7e7b4');
	x.strokeStyle = ink;
	x.lineCap = 'butt';
	x.lineJoin = 'round';
	x.lineWidth = w;
	/* both loops, running on into the crossing */
	x.beginPath();
	x.arc(L[0], L[1], r, -0.03, tl, true);
	x.stroke();
	x.beginPath();
	x.arc(R[0], R[1], r, Math.PI, 0.56, true);
	x.stroke();
	/* clear a channel either side of the crossing band */
	var a = [L[0] + r * Math.cos(tl), L[1] + r * Math.sin(tl)];
	var b = [R[0] - r * Math.cos(tl), R[1] - r * Math.sin(tl)];
	x.globalCompositeOperation = 'destination-out';
	x.lineWidth = w + gap * 2;
	x.beginPath();
	x.moveTo(a[0], a[1]);
	x.lineTo(b[0], b[1]);
	x.stroke();
	/* the band itself: bottom of the pink loop, across, and over the top of the cream one */
	x.globalCompositeOperation = 'source-over';
	x.lineWidth = w;
	x.beginPath();
	x.arc(L[0], L[1], r, Math.PI / 2, tl, true);
	x.lineTo(b[0], b[1]);
	x.arc(R[0], R[1], r, Math.PI + tl, -0.6, false);
	x.stroke();
	return logo;
}

/* The tube's picture is two kept layers, the glowing mark underneath and the glass on top,
	with the typed line between them. Only the line ever changes, so it is only repainted then. */
var under = null;
var over = null;
function layer(paint) {
	var c = K.canvas();
	c.width = SW * 2;
	c.height = SH * 2;
	var x = c.getContext('2d');
	x.scale(2, 2);
	roundRect(x, 0, 0, SW, SH, 44);
	x.clip();
	paint(x);
	return c;
}
function layers() {
	under = layer(function (x) {
		var bg = x.createRadialGradient(SW * 0.5, SH * 0.45, 30, SW * 0.5, SH * 0.5, SW * 0.72);
		bg.addColorStop(0, '#7a4662');
		bg.addColorStop(0.6, '#55304a');
		bg.addColorStop(1, '#2c1726');
		x.fillStyle = bg;
		x.fillRect(0, 0, SW, SH);
		x.shadowColor = 'rgba(255,170,190,0.7)';
		x.shadowBlur = 52;
		x.drawImage(mark(), SW / 2 - 150, 58, 300, 187.5);
	});
	over = layer(function (x) {
		x.fillStyle = 'rgba(20,6,16,0.16)';
		for (var y = 0; y < SH; y += 4) x.fillRect(0, y, SW, 1.5);
		var sheen = x.createLinearGradient(0, 0, SW * 0.7, SH);
		sheen.addColorStop(0, 'rgba(255,255,255,0.13)');
		sheen.addColorStop(0.35, 'rgba(255,255,255,0.02)');
		sheen.addColorStop(1, 'rgba(255,255,255,0)');
		x.fillStyle = sheen;
		x.fillRect(0, 0, SW, SH);
		var vig = x.createRadialGradient(SW / 2, SH / 2, SH * 0.35, SW / 2, SH / 2, SW * 0.7);
		vig.addColorStop(0, 'rgba(0,0,0,0)');
		vig.addColorStop(1, 'rgba(0,0,0,0.5)');
		x.fillStyle = vig;
		x.fillRect(0, 0, SW, SH);
	});
}

/* returns false when the picture is already showing this moment */
function drawScreen(ctx, t) {
	var line = typed(t);
	var caret = Math.floor(t * 2) % 2 === 0;
	var state = line + (caret ? '|' : '');
	if (state === ctx.__state) return false;
	ctx.__state = state;
	if (!under) layers();
	ctx.clearRect(0, 0, SW, SH);
	ctx.drawImage(under, 0, 0, SW, SH);
	ctx.shadowBlur = 14;
	ctx.shadowColor = 'rgba(255,200,170,0.7)';
	ctx.font = '700 27px Consolas, "Courier New", monospace';
	ctx.textAlign = 'left';
	ctx.fillStyle = '#ffe6c4';
	var full = '> ' + line;
	var x0 = SW / 2 - ctx.measureText('> ' + PHRASES[1]).width / 2;
	ctx.fillText(full, x0, 306);
	if (caret) ctx.fillRect(x0 + ctx.measureText(full).width + 4, 283, 15, 26);
	ctx.shadowBlur = 0;
	ctx.drawImage(over, 0, 0, SW, SH);
	return true;
}

export default function about(scene, camera, renderer) {
	renderer.toneMapping = T.ACESFilmicToneMapping;
	camera.fov = 30;
	var BG = 0x0d0b0d;
	scene.background = new T.Color(BG);
	scene.fog = new T.Fog(BG, 2.7, 4.6);

	var ENV = 0.22;
	var pmrem = new T.PMREMGenerator(renderer);
	scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
	pmrem.dispose();

	/* colours here are written as they should look on screen */
	function lin(hex) {
		return new T.Color(hex).convertSRGBToLinear();
	}
	function clay(color, o) {
		var m = new T.MeshStandardMaterial({
			color: lin(color),
			roughness: 0.78,
			metalness: 0,
			envMapIntensity: ENV
		});
		if (o) for (var k in o) m[k] = o[k];
		return m;
	}
	function shadows(m) {
		m.castShadow = true;
		m.receiveShadow = true;
		return m;
	}
	function outline(w, h, r) {
		var s = new T.Shape();
		var x = -w / 2;
		var y = -h / 2;
		s.moveTo(x + r, y);
		s.lineTo(x + w - r, y);
		s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
		s.lineTo(x + w, y + h - r);
		s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
		s.lineTo(x + r, y + h);
		s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
		s.lineTo(x, y + r);
		s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
		return s;
	}
	/* a box with soft edges, centred on its own origin; hole = [w, h, r, dx, dy] cuts a window through it front to back */
	function soft(w, h, d, r, mat, hole, fine) {
		var b = Math.min(r, d / 2 - 0.0005);
		var s = outline(w, h, Math.max(r, 0.0015));
		if (hole) {
			var hs = outline(hole[0], hole[1], hole[2]);
			var pts = hs.getPoints(8).reverse();
			var path = new T.Path();
			for (var i = 0; i < pts.length; i++) {
				if (i) path.lineTo(pts[i].x + (hole[3] || 0), pts[i].y + (hole[4] || 0));
				else path.moveTo(pts[i].x + (hole[3] || 0), pts[i].y + (hole[4] || 0));
			}
			s.holes.push(path);
		}
		var g = new T.ExtrudeGeometry(s, {
			depth: d - 2 * b,
			bevelEnabled: true,
			bevelThickness: b,
			bevelSize: b,
			bevelOffset: -b,
			bevelSegments: fine || 3,
			curveSegments: fine ? fine * 2 : 6
		});
		g.translate(0, 0, -(d / 2 - b));
		return shadows(new T.Mesh(g, mat));
	}
	/* a side profile in (z, y) pushed across the width */
	function profile(points, width, mat) {
		var s = new T.Shape();
		for (var i = 0; i < points.length; i++) {
			if (i) s.lineTo(points[i][0], points[i][1]);
			else s.moveTo(points[i][0], points[i][1]);
		}
		var g = new T.ExtrudeGeometry(s, {
			depth: width - 0.008,
			bevelEnabled: true,
			bevelThickness: 0.004,
			bevelSize: 0.004,
			bevelOffset: -0.004,
			bevelSegments: 3
		});
		g.rotateY(-Math.PI / 2);
		g.translate(width / 2 - 0.004, 0, 0);
		return shadows(new T.Mesh(g, mat));
	}
	function at(m, x, y, z) {
		m.position.set(x, y, z);
		return m;
	}

	/* ---------- the computer: built facing +Z, base on y = 0 ---------- */
	var pc = new T.Group();
	var salmon = clay(SALMON);
	var cream = clay(CREAM);
	var slot = clay(SALMON_DARK, { roughness: 0.9 });

	pc.add(at(soft(0.5, 0.168, 0.44, 0.012, salmon), 0, 0.084, -0.05));
	pc.add(at(soft(0.5, 0.372, 0.44, 0.014, salmon), 0, 0.358, -0.05));
	/* cream face plate with the screen opening */
	pc.add(at(soft(0.512, 0.384, 0.06, 0.014, cream, [0.4, 0.292, 0.03, 0, 0.004]), 0, 0.358, 0.176));
	/* amber lining seen around the tube */
	var lining = new T.Mesh(
		new T.PlaneGeometry(0.41, 0.3),
		new T.MeshStandardMaterial({
			color: lin(AMBER),
			roughness: 0.6,
			emissive: lin(AMBER),
			emissiveIntensity: 0.75,
			envMapIntensity: ENV
		})
	);
	pc.add(at(lining, 0, 0.362, 0.1715));

	/* the tube */
	var cv = K.canvas();
	cv.width = SW * 2;
	cv.height = SH * 2;
	var ctx = cv.getContext('2d');
	ctx.scale(2, 2);
	var tex = new T.CanvasTexture(cv);
	tex.colorSpace = T.SRGBColorSpace;
	tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
	var tubeGeo = new T.PlaneGeometry(0.386, 0.278, 24, 18);
	var tp = tubeGeo.attributes.position;
	for (var v = 0; v < tp.count; v++) {
		var ux = tp.getX(v) / 0.193;
		var uy = tp.getY(v) / 0.139;
		tp.setZ(v, (1 - ux * ux) * (1 - uy * uy) * 0.014);
	}
	tubeGeo.computeVertexNormals();
	var tubeMat = new T.MeshBasicMaterial({
		map: tex,
		toneMapped: false,
		alphaTest: 0.5
	});
	var tube = new T.Mesh(tubeGeo, tubeMat);
	pc.add(at(tube, 0, 0.362, 0.175));

	/* vents on the side */
	for (var s3 = 0; s3 < 3; s3++)
		pc.add(at(soft(0.006, 0.13, 0.012, 0.002, slot), -0.2505, 0.455, 0.1 - s3 * 0.036));
	for (var g6 = 0; g6 < 6; g6++)
		pc.add(at(soft(0.006, 0.006, 0.07, 0.002, slot), -0.2505, 0.05 + g6 * 0.013, 0.1));

	/* keyboard wedge: salmon body with a cream top and lip */
	pc.add(
		profile(
			[
				[0.15, 0],
				[0.52, 0],
				[0.52, 0.02],
				[0.49, 0.036],
				[0.24, 0.11],
				[0.15, 0.11]
			],
			0.5,
			salmon
		)
	);
	pc.add(
		profile(
			[
				[0.15, 0.135],
				[0.245, 0.135],
				[0.5, 0.062],
				[0.526, 0.04],
				[0.526, 0.014],
				[0.5, 0.014],
				[0.49, 0.034],
				[0.24, 0.108],
				[0.15, 0.108]
			],
			0.512,
			cream
		)
	);

	var keys = new T.Group();
	keys.position.set(0, 0.136, 0.245);
	keys.rotation.x = Math.atan2(0.073, 0.255);
	var keyMat = clay(KEY, { roughness: 0.7 });
	var pinkMat = clay(KEY_PINK, { roughness: 0.7 });
	var cap = soft(0.03, 0.03, 0.02, 0.004, keyMat, null, 2).geometry;
	cap.rotateX(-Math.PI / 2);
	var tan = [];
	for (var row = 0; row < 3; row++) {
		for (var col = 0; col < 11; col++)
			tan.push([0.03, -0.18 + col * 0.036 + (row - 1) * 0.008, 0.05 + row * 0.04]);
	}
	tan.push([0.2, 0, 0.172]);
	function caps(list, mat) {
		var im = shadows(new T.InstancedMesh(cap, mat, list.length));
		var m4 = new T.Matrix4();
		for (var i = 0; i < list.length; i++) {
			m4.makeScale(list[i][0] / 0.03, 1, 1);
			m4.setPosition(list[i][1], 0.012, list[i][2]);
			im.setMatrixAt(i, m4);
		}
		keys.add(im);
	}
	caps(tan, keyMat);
	caps(
		[
			[0.085, -0.155, 0.172],
			[0.085, 0.155, 0.172]
		],
		pinkMat
	);
	pc.add(keys);

	pc.rotation.y = Math.PI + 0.5;
	scene.add(pc);

	/* ---------- the desk and the wall ---------- */
	var desk = soft(4.4, 7.0, 0.08, 0.02, clay(0x2b1b20, { roughness: 0.6 }));
	desk.rotation.x = -Math.PI / 2;
	desk.position.set(0, -0.04, -1.9);
	scene.add(desk);

	var glowCv = K.canvas();
	glowCv.width = glowCv.height = 256;
	var gx = glowCv.getContext('2d');
	var gg = gx.createRadialGradient(128, 128, 0, 128, 128, 128);
	gg.addColorStop(0, 'rgba(182,115,96,0.55)');
	gg.addColorStop(0.35, 'rgba(182,115,96,0.2)');
	gg.addColorStop(0.7, 'rgba(120,70,90,0.05)');
	gg.addColorStop(1, 'rgba(0,0,0,0)');
	gx.fillStyle = gg;
	gx.fillRect(0, 0, 256, 256);
	var glowTex = new T.CanvasTexture(glowCv);
	glowTex.colorSpace = T.SRGBColorSpace;
	var wall = new T.Mesh(
		new T.PlaneGeometry(12, 6),
		new T.MeshBasicMaterial({ color: lin(0x120d12), fog: false })
	);
	wall.position.set(0, 1.5, 1.6);
	wall.rotation.y = Math.PI;
	scene.add(wall);
	var halo = new T.Mesh(
		new T.PlaneGeometry(3.4, 3.4),
		new T.MeshBasicMaterial({
			map: glowTex,
			transparent: true,
			depthWrite: false,
			fog: false
		})
	);
	halo.position.set(0.1, 0.45, 1.58);
	halo.rotation.y = Math.PI;
	scene.add(halo);

	/* ---------- things on the desk ---------- */
	/* two books, after the ones on the old site */
	function book(w, d, h, color, x, z, y, turn) {
		var b = new T.Group();
		var cover = clay(color, { roughness: 0.6 });
		b.add(at(soft(w, d, 0.006, 0.002, cover), 0, 0, 0));
		var pages = soft(w - 0.014, d - 0.012, h - 0.012, 0.002, clay(0xe9e2d6));
		b.add(at(pages, 0.004, 0, h / 2));
		b.add(at(soft(w, d, 0.006, 0.002, cover), 0, 0, h));
		var spine = soft(0.006, d, h + 0.006, 0.002, cover);
		b.add(at(spine, -w / 2 + 0.003, 0, h / 2));
		b.rotation.x = -Math.PI / 2;
		var holder = new T.Group();
		holder.add(b);
		holder.position.set(x, y + 0.003, z);
		holder.rotation.y = turn;
		scene.add(holder);
	}
	book(0.3, 0.215, 0.05, 0xd8436f, -0.62, 0.02, 0, 0.35);
	book(0.27, 0.2, 0.044, 0x5aa9de, -0.63, 0.03, 0.056, 0.62);

	/* mug with a little steam */
	var mug = new T.Group();
	var mugMat = clay(CREAM, { roughness: 0.5 });
	var cup = shadows(new T.Mesh(new T.CylinderGeometry(0.046, 0.04, 0.095, 28, 1, true), mugMat));
	mugMat.side = T.DoubleSide;
	mug.add(at(cup, 0, 0.0475, 0));
	mug.add(
		at(shadows(new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.006, 28), mugMat)), 0, 0.003, 0)
	);
	var band = new T.Mesh(new T.CylinderGeometry(0.0468, 0.0445, 0.022, 28, 1, true), clay(SALMON));
	mug.add(at(band, 0, 0.056, 0));
	var coffee = new T.Mesh(new T.CircleGeometry(0.0445, 28), clay(0x3a1f12, { roughness: 0.35 }));
	coffee.rotation.x = -Math.PI / 2;
	mug.add(at(coffee, 0, 0.089, 0));
	var crema = new T.Mesh(new T.RingGeometry(0.036, 0.0445, 28), clay(0x6b3f24, { roughness: 0.5 }));
	crema.rotation.x = -Math.PI / 2;
	mug.add(at(crema, 0, 0.0893, 0));
	var handle = shadows(new T.Mesh(new T.TorusGeometry(0.027, 0.007, 10, 22, Math.PI), mugMat));
	handle.rotation.z = -Math.PI / 2;
	mug.add(at(handle, 0.045, 0.05, 0));
	mug.position.set(-0.6, 0, -0.3);
	mug.rotation.y = 2.2;
	scene.add(mug);
	var puffTex = new T.CanvasTexture(glowCv);
	var puffs = [];
	for (var pf = 0; pf < 4; pf++) {
		var sp = new T.Sprite(
			new T.SpriteMaterial({
				map: puffTex,
				color: 0xfff0e0,
				transparent: true,
				opacity: 0,
				depthWrite: false
			})
		);
		sp.scale.setScalar(0.07);
		scene.add(sp);
		puffs.push(sp);
	}

	/* floppy disks, fanned */
	var DISKS = [
		[SALMON, 0.0],
		[0x3f9d98, 0.42],
		[CREAM, -0.3]
	];
	for (var d3 = 0; d3 < DISKS.length; d3++) {
		var disk = new T.Group();
		var body = soft(0.09, 0.094, 0.004, 0.0015, clay(DISKS[d3][0], { roughness: 0.55 }));
		disk.add(body);
		disk.add(
			at(
				soft(
					0.044,
					0.03,
					0.0046,
					0.001,
					new T.MeshStandardMaterial({
						color: lin(0xc9c9cc),
						roughness: 0.3,
						metalness: 0.9,
						envMapIntensity: 0.9
					})
				),
				0.006,
				0.032,
				0
			)
		);
		disk.add(at(soft(0.066, 0.036, 0.0044, 0.001, clay(0xf6efe2)), 0, -0.024, 0));
		disk.rotation.x = -Math.PI / 2;
		var dh = new T.Group();
		dh.add(disk);
		dh.position.set(0.43 + d3 * 0.016, 0.003 + d3 * 0.0046, -0.14 + d3 * 0.014);
		dh.rotation.y = 3.3 + DISKS[d3][1];
		scene.add(dh);
	}

	/* a two-button mouse on its lead */
	var mouse = new T.Group();
	var shell = soft(0.062, 0.1, 0.03, 0.012, cream);
	shell.rotation.x = -Math.PI / 2;
	mouse.add(at(shell, 0, 0.016, 0));
	var btnMat = clay(0xe2c79c, { roughness: 0.6 });
	for (var mb = -1; mb <= 1; mb += 2) {
		var btn = soft(0.027, 0.036, 0.006, 0.0025, btnMat);
		btn.rotation.x = -Math.PI / 2;
		mouse.add(at(btn, mb * 0.0148, 0.031, 0.027));
	}
	mouse.position.set(-0.9, 0, -0.26);
	mouse.rotation.y = 0.25;
	scene.add(mouse);
	mouse.updateMatrixWorld(true);
	var nose = mouse.localToWorld(new T.Vector3(0, 0.014, 0.05));
	var lead = new T.CatmullRomCurve3([
		nose,
		new T.Vector3(nose.x - 0.02, 0.005, nose.z + 0.1),
		new T.Vector3(-0.98, 0.005, 0.12),
		new T.Vector3(-0.8, 0.005, 0.4),
		new T.Vector3(-0.5, 0.005, 0.56),
		new T.Vector3(-0.22, 0.005, 0.5),
		new T.Vector3(-0.06, 0.02, 0.3)
	]);
	scene.add(
		shadows(new T.Mesh(new T.TubeGeometry(lead, 64, 0.0035, 6), clay(0xd9c3a0, { roughness: 0.6 })))
	);

	/* a small cactus: one trunk, two arms growing out of it and turning up */
	var plant = new T.Group();
	var potMat = clay(SALMON);
	plant.add(
		at(shadows(new T.Mesh(new T.CylinderGeometry(0.052, 0.04, 0.07, 32), potMat)), 0, 0.035, 0)
	);
	plant.add(
		at(shadows(new T.Mesh(new T.CylinderGeometry(0.056, 0.056, 0.014, 32), potMat)), 0, 0.07, 0)
	);
	plant.add(
		at(
			new T.Mesh(
				new T.CylinderGeometry(0.049, 0.049, 0.004, 32),
				clay(0x3a2a22, { roughness: 0.95 })
			),
			0,
			0.078,
			0
		)
	);
	var green = clay(0x6f9d74, { roughness: 0.85 });
	function stem(points, r) {
		var path = [];
		for (var i = 0; i < points.length; i++)
			path.push(new T.Vector3(points[i][0], points[i][1], points[i][2]));
		plant.add(
			shadows(
				new T.Mesh(
					new T.TubeGeometry(new T.CatmullRomCurve3(path, false, 'catmullrom', 0.4), 22, r, 14),
					green
				)
			)
		);
		var tip = shadows(new T.Mesh(new T.SphereGeometry(r, 14, 10), green));
		tip.position.copy(path[path.length - 1]);
		plant.add(tip);
	}
	stem(
		[
			[0, 0.07, 0],
			[0, 0.14, 0],
			[0, 0.215, 0]
		],
		0.027
	);
	stem(
		[
			[0, 0.125, 0],
			[0.04, 0.128, 0.004],
			[0.062, 0.142, 0.006],
			[0.066, 0.168, 0.006],
			[0.066, 0.2, 0.006]
		],
		0.0145
	);
	stem(
		[
			[0, 0.152, 0],
			[-0.036, 0.155, -0.004],
			[-0.056, 0.168, -0.006],
			[-0.059, 0.19, -0.006],
			[-0.059, 0.212, -0.006]
		],
		0.013
	);
	plant.position.set(-0.42, 0, 0.42);
	plant.rotation.y = 0.5;
	scene.add(plant);

	/* desk lamp, lit */
	var lamp = new T.Group();
	var lampMat = clay(CREAM, { roughness: 0.45 });
	lamp.add(
		at(shadows(new T.Mesh(new T.CylinderGeometry(0.075, 0.085, 0.022, 32), lampMat)), 0, 0.011, 0)
	);
	function rod(a, b) {
		var A = new T.Vector3(a[0], a[1], a[2]);
		var B = new T.Vector3(b[0], b[1], b[2]);
		var m = shadows(
			new T.Mesh(
				new T.CylinderGeometry(0.008, 0.008, A.distanceTo(B), 12),
				clay(SALMON, { roughness: 0.5 })
			)
		);
		m.position.copy(A).add(B).multiplyScalar(0.5);
		m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize());
		lamp.add(m);
	}
	rod([0, 0.02, 0], [-0.1, 0.36, 0]);
	rod([-0.1, 0.36, 0], [0.16, 0.56, 0]);
	lamp.add(at(shadows(new T.Mesh(new T.SphereGeometry(0.016, 14, 10), lampMat)), -0.1, 0.36, 0));
	var head = new T.Group();
	var shade = shadows(
		new T.Mesh(
			new T.CylinderGeometry(0.03, 0.085, 0.11, 28, 1, true),
			clay(SALMON, { roughness: 0.5, side: T.DoubleSide })
		)
	);
	head.add(shade);
	head.add(
		at(
			shadows(new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.004, 20), clay(SALMON))),
			0,
			0.055,
			0
		)
	);
	var bulb = new T.Mesh(
		new T.SphereGeometry(0.03, 18, 12),
		new T.MeshBasicMaterial({ color: 0xffe2b8, toneMapped: false })
	);
	head.add(at(bulb, 0, -0.02, 0));
	head.position.set(0.18, 0.56, 0);
	head.rotation.z = 0.8;
	lamp.add(head);
	var bulbGlow = new T.Sprite(
		new T.SpriteMaterial({
			map: glowTex,
			color: 0xffd2a0,
			transparent: true,
			opacity: 0.9,
			depthWrite: false,
			blending: T.AdditiveBlending,
			fog: false
		})
	);
	bulbGlow.scale.setScalar(0.42);
	head.add(at(bulbGlow, 0, -0.05, 0));
	lamp.position.set(-0.78, 0, 0.62);
	lamp.rotation.y = 0.35;
	scene.add(lamp);

	/* ---------- light ---------- */
	scene.add(new T.HemisphereLight(0xb89aa8, 0x1a1012, 0.27));
	/* the key light comes from over the viewer's left shoulder */
	var spot = new T.SpotLight(0xffd9b8, 1.35, 7, 0.42, 0.9, 1);
	spot.position.set(1.1, 1.8, -1.5);
	spot.target.position.set(-0.1, 0.1, 0);
	scene.add(spot.target);
	spot.castShadow = true;
	spot.shadow.mapSize.set(1536, 1536);
	spot.shadow.camera.near = 0.5;
	spot.shadow.camera.far = 6;
	spot.shadow.bias = -0.0006;
	spot.shadow.normalBias = 0.01;
	spot.shadow.radius = 4;
	scene.add(spot);
	/* the desk lamp throws its own pool */
	lamp.updateMatrixWorld(true);
	var bulbAt = bulb.getWorldPosition(new T.Vector3());
	var pool = new T.SpotLight(0xffc48a, 2.6, 2.4, 0.8, 0.7, 1.4);
	pool.position.copy(bulbAt);
	pool.target.position.set(-0.45, 0, 0.1);
	scene.add(pool.target);
	scene.add(pool);
	var rim = new T.DirectionalLight(0xb67360, 0.7);
	rim.position.set(-2, 1.2, 1.5);
	scene.add(rim);
	var screenGlow = new T.PointLight(0xff9cc0, 1.6, 1.6, 2);
	pc.updateMatrixWorld(true);
	screenGlow.position.copy(pc.localToWorld(new T.Vector3(0, 0.3, 0.42)));
	scene.add(screenGlow);

	/* dust in the lamp light, scattered from a fixed sequence so every render of the scene matches */
	var N = 60;
	var seed = 7;
	function rnd() {
		seed = (seed * 16807) % 2147483647;
		return (seed - 1) / 2147483646;
	}
	var seeds = [];
	var dustGeo = new T.BufferGeometry();
	var dpos = new Float32Array(N * 3);
	for (var n = 0; n < N; n++)
		seeds.push([
			rnd() * 1.6 - 0.6,
			rnd() * 0.75 + 0.03,
			rnd() * 1.2 - 0.7,
			rnd() * 6.28,
			0.3 + rnd() * 0.7
		]);
	dustGeo.setAttribute('position', new T.BufferAttribute(dpos, 3));
	var dust = new T.Points(
		dustGeo,
		new T.PointsMaterial({
			color: 0xffd9b0,
			size: 0.006,
			transparent: true,
			opacity: 0.5,
			depthWrite: false,
			blending: T.AdditiveBlending
		})
	);
	scene.add(dust);

	var TARGET = [0, 0.27, 0.05];
	var CAM = [0.15, 0.42, -2.05];
	var base = { pos: [0, 0, 0], shiftRight: 0, shiftUp: 0 };
	var lastDraw = -1;
	return {
		shadowEvery: 0,
		frame: function (aspect) {
			var k = Math.max(0, Math.min(1, (aspect - 0.7) / 0.8));
			var far = 1 + (1 - k) * 0.6;
			base.pos = [TARGET[0] + CAM[0] * far, TARGET[1] + CAM[1] * far, TARGET[2] + CAM[2] * far];
			base.shiftRight = -0.33 * k - 0.13 * (1 - k);
			base.shiftUp = 0.5 * (1 - k);
		},
		update: function (t) {
			var sw = Math.sin(t * 0.15) * 0.05;
			var c = Math.cos(sw);
			var sn = Math.sin(sw);
			var dx = base.pos[0] - TARGET[0];
			var dz = base.pos[2] - TARGET[2];
			K.aim(
				camera,
				[
					TARGET[0] + dx * c - dz * sn,
					base.pos[1] + Math.sin(t * 0.11) * 0.02,
					TARGET[2] + dx * sn + dz * c
				],
				TARGET,
				base.shiftRight,
				base.shiftUp
			);

			if (Math.abs(t - lastDraw) > 1 / 20) {
				lastDraw = t;
				if (drawScreen(ctx, t)) tex.needsUpdate = true;
			}
			var flick = 0.96 + Math.sin(t * 13) * 0.015 + Math.sin(t * 2.1) * 0.02;
			tubeMat.color.setScalar(flick);
			screenGlow.intensity = 1.6 * flick;

			for (var i = 0; i < puffs.length; i++) {
				var k2 = (t * 0.22 + i / puffs.length) % 1;
				puffs[i].position.set(
					mug.position.x + Math.sin(t * 0.7 + i * 2) * 0.012 * k2 * 3,
					0.1 + k2 * 0.2,
					mug.position.z + Math.cos(t * 0.5 + i) * 0.01
				);
				puffs[i].material.opacity = Math.sin(k2 * Math.PI) * 0.16;
				puffs[i].scale.setScalar(0.05 + k2 * 0.08);
			}
			for (var j = 0; j < N; j++) {
				var s = seeds[j];
				dpos[j * 3] = s[0] + Math.sin(t * 0.12 * s[4] + s[3]) * 0.08;
				dpos[j * 3 + 1] = s[1] + Math.sin(t * 0.09 * s[4] + s[3] * 2) * 0.05;
				dpos[j * 3 + 2] = s[2] + Math.cos(t * 0.1 * s[4] + s[3]) * 0.08;
			}
			dustGeo.attributes.position.needsUpdate = true;
		}
	};
}
