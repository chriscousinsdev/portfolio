// @ts-nocheck
/* Sanlam Payments Processor scene: a desk with the merchant portal on the
   monitor, running sign in, login history, sign out. The portal is drawn
   to a canvas texture from the Sanlam Payments design. Everything on it that
   would be data or copy is made up, and drawn blurred under a bar. */
import * as T from 'three';
import { RoomEnvironment } from './room.js';
import { K } from './kit.js';

var W = 1024;
var H = 600;
var CYCLE = 15;
var SCALE = 1.5; /* texture pixels per page pixel */

/* Sanlam Payments design system */
var BLUE = '#0075C9';
var BLUE_800 = '#004E86';
var BLUE_200 = '#C7E0F4';
var BLUE_100 = '#E4F0FA';
var BLUE_50 = '#F3F8FD';
var NAVY = '#143D6B';
var YELLOW = '#FBC02D';
var YELLOW_700 = '#D99C00';
var ICE = '#F4F7FA';
var STONE_100 = '#E4E8EE';
var STONE_200 = '#C7CED8';
var INK = '#1B2330';
var INK_700 = '#2B3340';
var MUTED = '#55607A';
var FONT = '"Helvetica Neue", Helvetica, Inter, "Segoe UI", Arial, sans-serif';

/* the flow: sign in, read the login history, sign out */
var T_SIGNIN = 2.3; /* click "Continue to sign in" */
var T_PORTAL = 3.7; /* the portal has loaded */
var T_DOWN = [5.2, 6.3];
var T_UP = [8.6, 9.6];
var T_SIGNOUT = 11.1; /* click "Sign out" */
var T_OUT = 11.3; /* back on the sign-in page */
var SCROLL = 190;
var CTA = [292, 344, 440, 58];
var OUT = [876, 176, 120, 46];

var KEYS = [
	[0, 860, 170],
	[0.8, 860, 170],
	[2.1, 512, 375],
	[3.9, 512, 375],
	[4.9, 610, 400],
	[9.7, 610, 400],
	[10.9, 938, 200],
	[11.5, 938, 200],
	[12.8, 860, 170],
	[15, 860, 170]
];
var CLICKS = [T_SIGNIN, T_SIGNOUT];

function ease(k) {
	return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

function span(t, a) {
	return ease(Math.max(0, Math.min(1, (t - a[0]) / (a[1] - a[0]))));
}

function cursorAt(t) {
	for (var i = 0; i < KEYS.length - 1; i++) {
		var a = KEYS[i];
		var b = KEYS[i + 1];
		if (t >= a[0] && t <= b[0]) {
			var k = ease((t - a[0]) / Math.max(0.0001, b[0] - a[0]));
			return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
		}
	}
	return [KEYS[0][1], KEYS[0][2]];
}

function inside(x, y, r) {
	return x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3];
}

function rr(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
}

function text(ctx, s, x, y, font, color, align) {
	ctx.font = font;
	ctx.fillStyle = color;
	ctx.textAlign = align || 'left';
	ctx.fillText(s, x, y);
	ctx.textAlign = 'left';
}

/* Hidden text: drawn far too small to read, stretched back up so it smears, with a
   soft bar laid over it. This is done by hand because not every browser can blur on a canvas. */
var SMEAR = 5;
function hidden(ctx, s, x, y, font, color, align) {
	ctx.font = font;
	var size = parseFloat(/([\d.]+)px/.exec(font)[1]);
	var w = ctx.measureText(s).width;
	var left = (align === 'center' ? x - w / 2 : x) - SMEAR;
	var bw = w + SMEAR * 2;
	var bh = size * 1.5;
	var small = K.canvas();
	small.width = Math.ceil(bw / SMEAR);
	small.height = Math.ceil(bh / SMEAR);
	var k = small.getContext('2d');
	k.scale(small.width / bw, small.height / bh);
	k.font = font;
	k.fillStyle = color;
	k.fillText(s, SMEAR, size * 1.1);
	ctx.imageSmoothingEnabled = true;
	ctx.drawImage(small, left, y - size * 1.1, bw, bh);
	ctx.save();
	ctx.globalAlpha = 0.13;
	ctx.fillStyle = color;
	rr(ctx, left, y - size * 0.95, bw, size * 1.3, size * 0.3);
	ctx.fill();
	ctx.restore();
	return w;
}

/* a paragraph of hidden text */
function wrap(ctx, s, x, y, maxW, lh, font, color) {
	ctx.font = font;
	var words = s.split(' ');
	var lines = [];
	var line = '';
	for (var i = 0; i < words.length; i++) {
		var next = line ? line + ' ' + words[i] : words[i];
		if (line && ctx.measureText(next).width > maxW) {
			lines.push(line);
			line = words[i];
		} else {
			line = next;
		}
	}
	if (line) lines.push(line);
	for (var n = 0; n < lines.length; n++) hidden(ctx, lines[n], x, y + n * lh, font, color);
	return y + (lines.length - 1) * lh;
}

function spaced(ctx, px) {
	if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px';
}

function pill(ctx, s, x, y, h, font, bg, fg, track, hide) {
	ctx.font = font;
	spaced(ctx, track || 0);
	var w = ctx.measureText(s).width + h * 0.9;
	rr(ctx, x, y, w, h, h / 2);
	ctx.fillStyle = bg;
	ctx.fill();
	if (hide) {
		hidden(ctx, s, x + h * 0.45, y + h / 2 + 5, font, fg);
	} else {
		ctx.fillStyle = fg;
		ctx.textBaseline = 'middle';
		ctx.fillText(s, x + h * 0.45, y + h / 2 + 1);
		ctx.textBaseline = 'alphabetic';
	}
	spaced(ctx, 0);
	return w;
}

function envBanner(ctx) {
	ctx.fillStyle = '#FFF4D2';
	ctx.fillRect(0, 0, W, 30);
	ctx.fillStyle = '#FDDF87';
	ctx.fillRect(0, 29, W, 1);
	hidden(
		ctx,
		'Lorem - ipsum dolor sit amet, consectetur adipiscing',
		W / 2,
		20,
		'600 14px ' + FONT,
		'#5C4400',
		'center'
	);
}

/* company name, product name and the portal tag; the tag sits beside them or on its own row */
function brand(ctx, x, y, h, stacked) {
	var mark = '700 ' + Math.round(h * 0.95) + 'px ' + FONT;
	text(ctx, 'Sanlam', x, y + h * 0.8, mark, BLUE);
	var lw = ctx.measureText('Sanlam').width;
	ctx.fillStyle = STONE_200;
	ctx.fillRect(x + lw + 13, y + 3, 1, h - 6);
	text(
		ctx,
		'Payments',
		x + lw + 27,
		y + h * 0.72,
		'700 ' + Math.round(h * 0.6) + 'px ' + FONT,
		NAVY
	);
	var nameW = ctx.measureText('Payments').width;
	if (stacked)
		pill(ctx, 'MERCHANT PORTAL', x, y + h + 12, 27, '600 13px ' + FONT, BLUE_100, BLUE_800, 1.8);
	else
		pill(
			ctx,
			'MERCHANT PORTAL',
			x + lw + 27 + nameW + 14,
			y + (h - 27) / 2,
			27,
			'600 13px ' + FONT,
			BLUE_100,
			BLUE_800,
			1.8
		);
}

function signInPage(ctx) {
	envBanner(ctx);
	ctx.fillStyle = BLUE;
	ctx.fillRect(0, 30, W, H - 30);

	ctx.save();
	ctx.shadowColor = 'rgba(20,61,107,0.32)';
	ctx.shadowBlur = 60;
	ctx.shadowOffsetY = 24;
	rr(ctx, 252, 62, 520, 486, 24);
	ctx.fillStyle = '#FFFFFF';
	ctx.fill();
	ctx.restore();

	brand(ctx, 292, 100, 40, true);
	text(ctx, 'Sign in', 292, 234, '700 38px ' + FONT, NAVY);
	wrap(
		ctx,
		'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim.',
		292,
		268,
		440,
		26,
		'400 18px ' + FONT,
		MUTED
	);

	cta(ctx, 0, true);

	rr(ctx, 292, 424, 440, 86, 12);
	ctx.fillStyle = BLUE_50;
	ctx.fill();
	ctx.lineWidth = 1;
	ctx.strokeStyle = BLUE_200;
	ctx.stroke();
	wrap(
		ctx,
		'Duis aute irure dolor in reprehenderit in voluptate velit esse. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui.',
		308,
		450,
		410,
		22,
		'400 15.5px ' + FONT,
		INK_700
	);

	text(ctx, 'Need help?', W / 2, 582, '400 14px ' + FONT, '#FFFFFF', 'center');
}

/* the yellow button: state 0 resting, 1 hovered, 2 signing in */
function cta(ctx, state, glow) {
	ctx.save();
	if (glow) {
		ctx.shadowColor = 'rgba(251,192,45,0.4)';
		ctx.shadowBlur = 22;
		ctx.shadowOffsetY = 7;
	}
	rr(ctx, CTA[0], CTA[1], CTA[2], CTA[3], 12);
	ctx.fillStyle = state ? YELLOW_700 : YELLOW;
	ctx.fill();
	ctx.restore();
	if (state === 2) {
		ctx.lineWidth = 3.5;
		ctx.strokeStyle = 'rgba(20,61,107,0.25)';
		ctx.beginPath();
		ctx.arc(436, 373, 11, 0, Math.PI * 2);
		ctx.stroke();
		text(ctx, 'Signing in', 460, 380, '600 21px ' + FONT, NAVY);
	} else {
		text(ctx, 'Continue to sign in', 512, 380, '600 21px ' + FONT, NAVY, 'center');
	}
}

function card(ctx, x, y, w, h) {
	ctx.save();
	ctx.shadowColor = 'rgba(20,61,107,0.08)';
	ctx.shadowBlur = 4;
	ctx.shadowOffsetY = 1;
	rr(ctx, x, y, w, h, 16);
	ctx.fillStyle = '#FFFFFF';
	ctx.fill();
	ctx.restore();
	ctx.lineWidth = 1;
	ctx.strokeStyle = STONE_100;
	ctx.stroke();
}

function outlined(ctx, s, r, hover) {
	rr(ctx, r[0], r[1], r[2], r[3], 10);
	ctx.fillStyle = '#FFFFFF';
	ctx.fill();
	ctx.lineWidth = 1.5;
	ctx.strokeStyle = hover ? BLUE : STONE_200;
	ctx.stroke();
	text(
		ctx,
		s,
		r[0] + r[2] / 2,
		r[1] + r[3] / 2 + 6,
		'600 17px ' + FONT,
		hover ? BLUE : NAVY,
		'center'
	);
}

/* none of this is real: it only gives the bars something to cover */
var WHO = [
	['Name', 'J. Tamsin'],
	['Organisation', 'Brightwater Co'],
	['Role', 'Standard user - group four'],
	['Sign-in method', 'Passkey (Orbit)'],
	['Session started', '03 Feb 2031 11:26']
];
var COLS = [
	['WHEN (SAST)', 0],
	['METHOD', 232],
	['RESULT', 346],
	['IP ADDRESS', 486],
	['ENDED', 664]
];
var LOGINS = [
	['03 Feb 2031 11:26', 'Key', 'Lorem', '192.0.2.44', 'Ipsum dolor'],
	['29 Jan 2031 14:09', 'Code', 'Ipsum', '192.0.2.171', 'Sit amet 19:33'],
	['21 Jan 2031 09:47', 'Key', 'Dolor', '192.0.2.8', 'Consectetur 16:15']
];

function portalPage(ctx) {
	ctx.fillStyle = ICE;
	ctx.fillRect(0, 0, W, H + SCROLL);
	envBanner(ctx);

	/* header */
	ctx.fillStyle = '#FFFFFF';
	ctx.fillRect(0, 30, W, 120);
	ctx.fillStyle = STONE_100;
	ctx.fillRect(0, 97, W, 1);
	ctx.fillRect(0, 149, W, 1);
	brand(ctx, 28, 46, 36, false);
	ctx.font = '600 16px ' + FONT;
	var who = 'J. Tamsin - Brightwater Co east';
	var ww = ctx.measureText(who).width + 34;
	rr(ctx, 996 - ww, 42, ww, 44, 10);
	ctx.fillStyle = '#FFFFFF';
	ctx.fill();
	ctx.lineWidth = 1.5;
	ctx.strokeStyle = STONE_200;
	ctx.stroke();
	hidden(ctx, who, 996 - ww / 2, 70, '600 16px ' + FONT, NAVY, 'center');

	/* top nav */
	var tabs = ['Payouts', 'Connectors', 'Login history', 'Help and statuses'];
	var tx = 28;
	for (var i = 0; i < tabs.length; i++) {
		var on = i === 2;
		ctx.font = (on ? '600' : '500') + ' 17px ' + FONT;
		var tw = ctx.measureText(tabs[i]).width;
		text(ctx, tabs[i], tx + 14, 130, ctx.font, on ? NAVY : MUTED);
		if (on) {
			ctx.fillStyle = BLUE;
			ctx.fillRect(tx, 146, tw + 28, 3);
		}
		tx += tw + 32;
	}

	/* title row */
	text(ctx, 'Your account', 28, 212, '700 36px ' + FONT, NAVY);
	outlined(ctx, 'Sign out', OUT, false);

	/* signed in as */
	card(ctx, 28, 244, 968, 186);
	text(ctx, 'Signed in as', 52, 286, '700 23px ' + FONT, NAVY);
	for (var w = 0; w < WHO.length; w++) {
		var wx = 52 + (w % 3) * 310;
		var wy = 322 + Math.floor(w / 3) * 58;
		text(ctx, WHO[w][0], wx, wy, '600 14px ' + FONT, MUTED);
		hidden(ctx, WHO[w][1], wx, wy + 25, '400 17px ' + FONT, INK);
	}

	/* login history */
	card(ctx, 28, 450, 968, 312);
	text(ctx, 'Login history', 52, 492, '700 23px ' + FONT, NAVY);
	var X = 52;
	var Y = 512;
	rr(ctx, X, Y, 920, 198, 14);
	ctx.fillStyle = '#FFFFFF';
	ctx.fill();
	ctx.save();
	ctx.clip();
	ctx.fillStyle = '#FAFBFD';
	ctx.fillRect(X, Y, 920, 42);
	ctx.fillStyle = STONE_100;
	ctx.fillRect(X, Y + 42, 920, 1);
	spaced(ctx, 0.8);
	for (var c = 0; c < COLS.length; c++)
		text(ctx, COLS[c][0], X + 18 + COLS[c][1], Y + 27, '600 12.5px ' + FONT, MUTED);
	spaced(ctx, 0);
	for (var r = 0; r < LOGINS.length; r++) {
		var ry = Y + 42 + r * 52;
		if (r) {
			ctx.fillStyle = STONE_100;
			ctx.fillRect(X, ry, 920, 1);
		}
		hidden(ctx, LOGINS[r][0], X + 18, ry + 33, '400 17px ' + FONT, INK);
		hidden(ctx, LOGINS[r][1], X + 18 + COLS[1][1], ry + 33, '400 17px ' + FONT, INK);
		pill(
			ctx,
			LOGINS[r][2],
			X + 18 + COLS[2][1],
			ry + 13,
			27,
			'600 14px ' + FONT,
			'#DCEFE5',
			'#1F6B45',
			0,
			true
		);
		hidden(
			ctx,
			LOGINS[r][3],
			X + 18 + COLS[3][1],
			ry + 33,
			'400 16px ui-monospace, Consolas, Menlo, monospace',
			INK
		);
		hidden(ctx, LOGINS[r][4], X + 18 + COLS[4][1], ry + 33, '400 17px ' + FONT, INK);
	}
	ctx.restore();
	rr(ctx, X, Y, 920, 198, 14);
	ctx.lineWidth = 1;
	ctx.strokeStyle = STONE_100;
	ctx.stroke();
	hidden(
		ctx,
		'Ut enim ad minim veniam, quis nostrud exercitation ullamco.',
		52,
		740,
		'400 14px ' + FONT,
		MUTED
	);
}

/* Nothing is repainted while the scene runs. Each page is painted once into a picture, and the
	moving parts (pointer, button states, scrolling) are small pieces laid over the screen. */
function painted(w, h, paint) {
	var c = K.canvas();
	c.width = Math.round(w * SCALE);
	c.height = Math.round(h * SCALE);
	paint(c.getContext('2d'));
	return c;
}

function pointer(ctx) {
	ctx.translate(3, 3);
	ctx.beginPath();
	ctx.moveTo(0, 0);
	ctx.lineTo(0, 30);
	ctx.lineTo(8, 23);
	ctx.lineTo(14, 36);
	ctx.lineTo(19, 34);
	ctx.lineTo(13, 21);
	ctx.lineTo(23, 21);
	ctx.closePath();
	ctx.fillStyle = '#10151F';
	ctx.fill();
	ctx.lineWidth = 2.5;
	ctx.strokeStyle = '#FFFFFF';
	ctx.stroke();
}

/* where everything is at time t */
function flow(t) {
	var cur = cursorAt(t);
	var portal = t >= T_PORTAL && t < T_OUT;
	var sy = portal ? SCROLL * (span(t, T_DOWN) - span(t, T_UP)) : 0;
	var since = portal ? t - T_PORTAL : t >= T_OUT ? t - T_OUT : 1;
	var click = -1;
	for (var c = 0; c < CLICKS.length; c++) {
		var k = (t - CLICKS[c]) / 0.45;
		if (k >= 0 && k <= 1) click = k;
	}
	var busy = t >= T_SIGNIN && t < T_PORTAL;
	return {
		portal: portal,
		sy: sy,
		cx: cur[0],
		cy: cur[1],
		busy: busy,
		click: click,
		overCta: !portal && !busy && inside(cur[0], cur[1], CTA),
		overOut: portal && inside(cur[0], cur[1] + sy, OUT),
		flash: since < 0.22 ? (1 - since / 0.22) * 0.85 : 0
	};
}

export default function sanlam(scene, camera, renderer) {
	renderer.toneMapping = T.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 0.95;
	camera.fov = 30;
	var BG = 0x0d1119;
	scene.background = new T.Color(BG);
	scene.fog = new T.Fog(BG, 9, 22);

	var ENV = 0.16;
	var pmrem = new T.PMREMGenerator(renderer);
	scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
	pmrem.dispose();

	scene.add(new T.HemisphereLight(0x8fa4d8, 0x1a1714, 0.1));
	var key = new T.DirectionalLight(0xffc793, 0.75);
	key.position.set(3.4, 3.4, -3.0);
	key.target.position.set(0, 0.8, 0);
	scene.add(key.target);
	key.castShadow = true;
	key.shadow.mapSize.set(2048, 2048);
	key.shadow.camera.left = -3.5;
	key.shadow.camera.right = 3.5;
	key.shadow.camera.top = 3.5;
	key.shadow.camera.bottom = -3.5;
	key.shadow.camera.near = 0.5;
	key.shadow.camera.far = 14;
	key.shadow.bias = -0.0004;
	key.shadow.normalBias = 0.02;
	scene.add(key);

	/* Room shell */
	var floorMat = new T.MeshStandardMaterial({
		map: K.tex('wood_floor_diffuse.jpg', { srgb: true, repeat: [6, 6] }),
		normalMap: K.tex('wood_floor_nor_gl.jpg', { repeat: [6, 6] }),
		roughnessMap: K.tex('wood_floor_rough.jpg', { repeat: [6, 6] }),
		roughness: 0.9,
		envMapIntensity: ENV
	});
	var floor = new T.Mesh(new T.PlaneGeometry(14, 14), floorMat);
	floor.rotation.x = -Math.PI / 2;
	floor.receiveShadow = true;
	scene.add(floor);

	function wall(w, h, color) {
		var m = new T.MeshStandardMaterial({
			color: color,
			normalMap: K.tex('plastered_wall_04_nor_gl.jpg', { repeat: [w / 2, h / 2] }),
			roughness: 0.92,
			envMapIntensity: ENV
		});
		var mesh = new T.Mesh(new T.PlaneGeometry(w, h), m);
		mesh.receiveShadow = true;
		return mesh;
	}
	var back = wall(14, 3.2, 0x2a3446);
	back.position.set(0, 1.6, 1.05);
	back.rotation.y = Math.PI;
	scene.add(back);
	var side = wall(10, 3.2, 0x263042);
	side.position.set(3.3, 1.6, -3.9);
	side.rotation.y = -Math.PI / 2;
	scene.add(side);
	var skirt = new T.Mesh(
		new T.BoxGeometry(14, 0.1, 0.03),
		new T.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.6, envMapIntensity: ENV })
	);
	skirt.position.set(0, 0.05, 1.03);
	scene.add(skirt);

	/* Furniture (Poly Haven, CC0) */
	var DESK_Y = 0.79;
	K.place(scene, 'metal_office_desk', { pos: [0, 0, 0], rotY: Math.PI, env: ENV });
	K.place(scene, 'dining_chair_02', { pos: [0.05, 0, -0.66], rotY: 0.18, env: ENV });
	K.place(scene, 'desk_lamp_arm_01', { pos: [0.9, DESK_Y - 0.004, 0.482], env: ENV });
	K.place(scene, 'potted_plant_04', { pos: [-0.82, DESK_Y, 0.22], env: ENV });
	K.place(scene, 'potted_plant_02', { pos: [-1.55, 0.1, 0.45], scale: 1.5, env: ENV });
	K.place(scene, 'modern_wooden_cabinet', { pos: [2.0, 0, 0.66], rotY: Math.PI, env: ENV });
	K.place(scene, 'hanging_picture_frame_02', {
		pos: [1.55, 1.8, 1.04],
		rotY: Math.PI,
		scale: 1.4,
		env: ENV,
		done: function (root) {
			root.traverse(function (o) {
				if (o.isMesh && /glass/i.test(o.material.name)) o.visible = false;
			});
		}
	});
	K.place(scene, 'wall_clock', { pos: [-1.5, 2.1, 1.04], rotY: Math.PI, scale: 1.2, env: ENV });

	var lampLight = new T.PointLight(0xffb873, 1.5, 4.5, 2);
	lampLight.position.set(0.9, DESK_Y + 0.6, 0.24);
	scene.add(lampLight);

	/* Monitor with the portal on it */
	var SW = 1.04;
	var SH = (SW * H) / W;
	var monitor = new T.Group();
	monitor.position.set(0, DESK_Y, 0.18);
	monitor.rotation.y = Math.PI;
	var dark = new T.MeshStandardMaterial({
		color: 0x101114,
		roughness: 0.35,
		metalness: 0.3,
		envMapIntensity: ENV
	});
	var alu = new T.MeshStandardMaterial({
		color: 0xb9bcc2,
		roughness: 0.3,
		metalness: 0.9,
		envMapIntensity: 0.8
	});
	var foot = new T.Mesh(new T.CylinderGeometry(0.13, 0.14, 0.012, 40), alu);
	foot.position.y = 0.006;
	foot.castShadow = true;
	monitor.add(foot);
	var neck = new T.Mesh(new T.BoxGeometry(0.06, 0.3, 0.02), alu);
	neck.position.set(0, 0.15, -0.03);
	neck.castShadow = true;
	monitor.add(neck);
	var SY = 0.16 + SH / 2;
	var bezel = new T.Mesh(new T.BoxGeometry(SW + 0.024, SH + 0.024, 0.022), dark);
	bezel.position.y = SY;
	bezel.castShadow = true;
	monitor.add(bezel);
	var aniso = renderer.capabilities.getMaxAnisotropy();
	var pictures = [];
	function picture(w, h, paint) {
		var tx = new T.CanvasTexture(
			painted(w, h, function (x) {
				x.scale(SCALE, SCALE);
				paint(x);
			})
		);
		tx.colorSpace = T.SRGBColorSpace;
		tx.anisotropy = aniso;
		tx.userData = { paint: paint };
		pictures.push(tx);
		return tx;
	}
	/* the web font arrives after the first paint: paint again once it is in */
	function repaint() {
		for (var i = 0; i < pictures.length; i++) {
			var x = pictures[i].image.getContext('2d');
			x.setTransform(1, 0, 0, 1, 0, 0);
			x.clearRect(0, 0, pictures[i].image.width, pictures[i].image.height);
			x.scale(SCALE, SCALE);
			pictures[i].userData.paint(x);
			pictures[i].needsUpdate = true;
		}
	}
	var fonts = K.fonts();
	if (fonts && fonts.load) {
		Promise.all(
			['400', '500', '600', '700'].map(function (wt) {
				return fonts.load(wt + ' 16px Inter');
			})
		).then(repaint, function () {});
	}

	/* a flat piece on the glass, w by h page pixels; later pieces sit in front of earlier ones */
	var stack = 0;
	function piece(map, w, h, o) {
		o = o || {};
		var mat = new T.MeshBasicMaterial({
			map: map || null,
			color: o.color == null ? 0xffffff : o.color,
			toneMapped: false,
			transparent: !!o.clear,
			opacity: o.opacity == null ? 1 : o.opacity,
			depthWrite: !o.clear
		});
		var mesh = new T.Mesh(o.geo || new T.PlaneGeometry(1, 1), mat);
		mesh.scale.set((w / W) * SW, (h / H) * SH, 1);
		mesh.userData.size = [w, h];
		mesh.position.z = 0.0115 + stack * 0.0003;
		mesh.renderOrder = stack++;
		monitor.add(mesh);
		return mesh;
	}
	/* move a piece so its top left corner is at page pixel x, y */
	function put(mesh, x, y) {
		var sz = mesh.userData.size;
		mesh.position.x = ((x + sz[0] / 2) / W - 0.5) * SW;
		mesh.position.y = SY + (0.5 - (y + sz[1] / 2) / H) * SH;
	}

	var signPage = piece(picture(W, H, signInPage), W, H);
	put(signPage, 0, 0);
	var portalTex = picture(W, H + SCROLL, portalPage);
	portalTex.repeat.set(1, H / (H + SCROLL));
	var portalView = piece(portalTex, W, H);
	put(portalView, 0, 0);
	function ctaPicture(state) {
		return picture(CTA[2], CTA[3], function (x) {
			x.translate(-CTA[0], -CTA[1]);
			cta(x, state, false);
		});
	}
	var ctaHover = piece(ctaPicture(1), CTA[2], CTA[3], { clear: true });
	put(ctaHover, CTA[0], CTA[1]);
	var ctaBusy = piece(ctaPicture(2), CTA[2], CTA[3], { clear: true });
	put(ctaBusy, CTA[0], CTA[1]);
	var spinner = piece(
		picture(30, 30, function (x) {
			x.lineWidth = 3.5;
			x.strokeStyle = NAVY;
			x.beginPath();
			x.arc(15, 15, 11, 0, 1.7);
			x.stroke();
		}),
		30,
		30,
		{ clear: true }
	);
	put(spinner, 421, 358);
	var outHover = piece(
		picture(OUT[2] + 4, OUT[3] + 4, function (x) {
			x.translate(2 - OUT[0], 2 - OUT[1]);
			outlined(x, 'Sign out', OUT, true);
		}),
		OUT[2] + 4,
		OUT[3] + 4,
		{ clear: true }
	);
	var TRACK = H - 8;
	var THUMB = (TRACK * H) / (H + SCROLL);
	var bar = piece(null, 5, THUMB, {
		clear: true,
		color: new T.Color(0x1b2330).convertSRGBToLinear(),
		opacity: 0.28
	});
	var flash = piece(null, W, H, { clear: true, opacity: 0 });
	put(flash, 0, 0);
	var ripple = piece(null, 2, 2, {
		clear: true,
		color: new T.Color(0x143d6b).convertSRGBToLinear(),
		geo: new T.RingGeometry(0.44, 0.5, 40)
	});
	var cursor = piece(picture(30, 42, pointer), 30, 42, { clear: true });
	scene.add(monitor);

	var screenGlow = new T.PointLight(0xa9c8ff, 1.1, 3.2, 2);
	screenGlow.position.set(0, DESK_Y + 0.45, -0.25);
	scene.add(screenGlow);

	/* Keyboard and mouse */
	var kb = new T.Group();
	var kbBase = new T.Mesh(new T.BoxGeometry(0.44, 0.016, 0.14), alu);
	kbBase.castShadow = true;
	kb.add(kbBase);
	var keyMat = new T.MeshStandardMaterial({
		color: 0xf2f3f5,
		roughness: 0.6,
		envMapIntensity: ENV
	});
	var keyGeo = new T.BoxGeometry(0.024, 0.006, 0.024);
	var caps = new T.InstancedMesh(keyGeo, keyMat, 60);
	var capAt = new T.Matrix4();
	for (var r = 0; r < 4; r++) {
		for (var c = 0; c < 15; c++)
			caps.setMatrixAt(
				r * 15 + c,
				capAt.makeTranslation(-0.2 + c * 0.0285, 0.011, -0.045 + r * 0.03)
			);
	}
	kb.add(caps);
	kb.position.set(0.06, DESK_Y + 0.008, -0.24);
	scene.add(kb);
	var mouse = new T.Mesh(
		new T.SphereGeometry(0.035, 24, 16),
		new T.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.35, envMapIntensity: ENV })
	);
	mouse.scale.set(0.85, 0.5, 1.4);
	mouse.castShadow = true;
	var MOUSE = [-0.34, DESK_Y + 0.012, -0.24];
	mouse.position.set(MOUSE[0], MOUSE[1], MOUSE[2]);
	scene.add(mouse);
	var pad = new T.Mesh(
		new T.BoxGeometry(0.3, 0.004, 0.24),
		new T.MeshStandardMaterial({ color: 0x15171c, roughness: 0.95, envMapIntensity: ENV })
	);
	pad.position.set(MOUSE[0], DESK_Y + 0.002, MOUSE[2]);
	pad.receiveShadow = true;
	scene.add(pad);

	var CAM = [-1.2, 0.55, -2.5];
	var base = { pos: [0, 0, 0], shiftRight: -0.36, shiftUp: 0 };
	var TARGET = [-0.05, 1.1, 0.05];

	return {
		shadowEvery: 0,
		frame: function (aspect) {
			var k = Math.max(0, Math.min(1, (aspect - 0.7) / 0.8));
			var far = 1 + (1 - k) * 0.9;
			base.pos = [TARGET[0] + CAM[0] * far, TARGET[1] + CAM[1] * far, TARGET[2] + CAM[2] * far];
			base.shiftRight = -0.36 * k;
			base.shiftUp = 1.1 * (1 - k);
		},
		update: function (t) {
			var sw = Math.sin(t * 0.17) * 0.035;
			var c = Math.cos(sw);
			var sn = Math.sin(sw);
			var dx = base.pos[0] - TARGET[0];
			var dz = base.pos[2] - TARGET[2];
			K.aim(
				camera,
				[TARGET[0] + dx * c - dz * sn, base.pos[1], TARGET[2] + dx * sn + dz * c],
				TARGET,
				base.shiftRight,
				base.shiftUp
			);

			var tt = t % CYCLE;
			var f = flow(tt);
			signPage.visible = !f.portal;
			portalView.visible = f.portal;
			if (f.portal) portalTex.offset.y = 1 - portalTex.repeat.y - f.sy / (H + SCROLL);
			ctaHover.visible = f.overCta;
			ctaBusy.visible = spinner.visible = f.busy;
			if (f.busy) spinner.rotation.z = -tt * 7;
			outHover.visible = f.overOut;
			if (f.overOut) put(outHover, OUT[0] - 2, OUT[1] - 2 - f.sy);
			bar.visible = f.portal;
			if (f.portal) put(bar, W - 9, 4 + ((TRACK - THUMB) * f.sy) / SCROLL);
			flash.visible = f.flash > 0;
			flash.material.opacity = f.flash;
			ripple.visible = f.click >= 0;
			if (ripple.visible) {
				var rad = 8 + f.click * 30;
				ripple.userData.size = [rad * 2, rad * 2];
				ripple.scale.set(((rad * 2) / W) * SW, ((rad * 2) / H) * SH, 1);
				ripple.material.opacity = (1 - f.click) * 0.8;
				put(ripple, f.cx - rad, f.cy - rad);
			}
			put(cursor, f.cx - 3, f.cy - 3);

			screenGlow.color.setHex(f.portal ? 0xdbe6ff : 0x8fbcff);
		}
	};
}
