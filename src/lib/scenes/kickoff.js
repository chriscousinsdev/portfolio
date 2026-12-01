// @ts-nocheck
/* Rust Kickoff 2 scene, built from Rust's own models: inside a cave, a Kick
   hazmat player sits on a loot crate, arms folded, tapping a foot and watching
   the camera, while a scientist leans on a loaded pickup behind him with an AK. */
import * as T from 'three';
import { RoomEnvironment } from './room.js';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { K } from './kit.js';

/* Where the truck sits */
var TRUCK = { pos: [2.0, -0.1, 9.7], rotY: 1.04 };

/* The cave shell, the loaded pickup and the set dressing around them */
function buildSet(scene, prop, ENV, ctx) {
	prop('cave', 1.62, 0, 3.67, 1.55, 1, {
		ground: false,
		cast: false,
		done: function (root) {
			root.traverse(function (m) {
				if (m.isMesh && m.material) {
					m.material.metalness = 0;
					m.material.color.setRGB(0.74, 0.64, 0.46);
					m.material.side = T.DoubleSide;
					m.userData.cave = true;
					ctx.caveBlend(m);
				}
			});
			ctx.caveReady(root);
		}
	});

	var truck = new T.Group();
	truck.position.set(TRUCK.pos[0], TRUCK.pos[1], TRUCK.pos[2]);
	truck.rotation.y = TRUCK.rotY;
	scene.add(truck);
	ctx.onCave(function () {
		/* The cave floor rises and dips along the lorry's length, so it is pitched to stand on it:
			front and rear wheels each sit on their own ground, measured on the side the camera sees. */
		var c = Math.cos(TRUCK.rotY);
		var n = Math.sin(TRUCK.rotY);
		function ground(x, z) {
			return ctx.floorAt(TRUCK.pos[0] + x * c + z * n, TRUCK.pos[2] - x * n + z * c);
		}
		var FRONT = 3.3;
		var REAR = -2.25;
		var yf = ground(1.2, FRONT);
		var yr = Math.max(ground(1.2, -1.6), ground(1.2, -2.9));
		truck.rotation.order = 'YXZ';
		truck.rotation.x = -Math.atan2(yf - yr, FRONT - REAR);
		truck.position.y = yr + ((yf - yr) * (0 - REAR)) / (FRONT - REAR) - 0.015;
		/* the dark under the chassis, and a tighter patch where each tyre meets the sand */
		ctx.shade(truck, 0, 0.03, 0.2, 4.4, 10.5, 0.62);
		var TYRES = [
			[1.2, FRONT],
			[-1.2, FRONT],
			[1.2, -1.6],
			[-1.2, -1.6],
			[1.2, -2.9],
			[-1.2, -2.9]
		];
		for (var ty = 0; ty < TYRES.length; ty++)
			ctx.shade(truck, TYRES[ty][0], 0.035, TYRES[ty][1], 1.3, 1.9, 0.6);
		K.shadowDirty = true;
	});
	/* the flatbed lorry; the model faces the other way from the set's layout, so it is turned about */
	K.place(truck, 'lorry', {
		env: ENV,
		scale: 100,
		rotY: Math.PI,
		done: function (root) {
			/* rest the wheels on the ground */
			truck.updateWorldMatrix(true, true);
			var tb = new T.Box3().setFromObject(root);
			if (isFinite(tb.min.y)) root.position.y -= tb.min.y - truck.position.y;
			/* half width of the body, measured square-on */
			truck.rotation.y = 0;
			truck.updateWorldMatrix(true, true);
			var sq = new T.Box3().setFromObject(root);
			if (isFinite(sq.max.x))
				ctx.truckHalf = Math.min(sq.max.x - truck.position.x, truck.position.x - sq.min.x);
			truck.rotation.y = TRUCK.rotY;
			truck.updateWorldMatrix(true, true);
			root.traverse(function (m) {
				if (m.isMesh && m.material && /transparen/i.test(m.material.name)) {
					m.material.transparent = true;
					m.material.opacity = 0.35;
					m.material.depthWrite = false;
				}
			});
		}
	});
	/* load on the bed, in the truck's own space */
	var load = [
		['EliteCrate', 0.492, 1.085, -2.096, 1.505, 96],
		['lootbarrel', -0.55, 1.27, -0.85, 0.5, 100, 0x2f62b8],
		['lootbarrel', 0.45, 1.27, -0.9, 2.0, 100, 0xc0281c],
		['WoodenCrate2', -0.373, 1.168, -2.138, 1.509, 108.8]
	];
	for (var i = 0; i < load.length; i++) {
		(function (item) {
			K.place(truck, item[0], {
				env: ENV,
				scale: item[5],
				pos: [item[1], item[2], item[3]],
				rotY: item[4],
				done: function (root) {
					/* a painted drum: the colour goes over the model's own paint, its rust and dirt stay */
					if (item[6] == null) return;
					root.traverse(function (m) {
						if (m.isMesh && m.material) {
							m.material = m.material.clone();
							m.material.color.setHex(item[6]);
						}
					});
				}
			});
		})(load[i]);
	}

	/* crates waiting on the ground */
	prop('pallet_boxes_a', -2.314, 0.057, 4.966, 0.3, 1, {
		done: function (root) {
			ctx.pallet = root;
		}
	});
	prop('WoodenCrate2', -2.6, 0, 4.8, -0.2, 0.62);
	prop('EliteCrate', -3.6, 0, 5.2, 0.9, 0.6);

	/* cave formations: same rock family as the walls, sunk into the floor at the chamber's edges */
	var rocks = [
		['stalagmite_clump_a', 5.6, 4.6, 0.4, 1.0],
		['stalagmite_single_a', 6.3, 7.4, 2.2, 1.2],
		['stalagmite_single_a', 4.9, 12.6, 0.7, 1.3],
		['stalagmite_single_a', -6.9, 7.2, 4.0, 1.0]
	];
	function rockLook(root) {
		root.traverse(function (m) {
			if (m.isMesh && m.material) {
				m.material.metalness = 0;
				m.material.roughness = 1;
				m.material.color.setRGB(0.56, 0.47, 0.34);
			}
		});
	}
	for (var r = 0; r < rocks.length; r++) {
		prop(rocks[r][0], rocks[r][1], -0.22, rocks[r][2], rocks[r][3], rocks[r][4], {
			done: rockLook,
			sink: 0.22
		});
	}
}

export default function kickoff(scene, camera, renderer) {
	renderer.toneMapping = T.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 0.9;
	camera.fov = 30;

	function hash(n) {
		var s = Math.sin(n * 127.1) * 43758.5453;
		return s - Math.floor(s);
	}
	function smooth(k) {
		k = Math.max(0, Math.min(1, k));
		return k * k * (3 - 2 * k);
	}

	var DARK = 0x0b0804;
	scene.background = new T.Color(DARK);
	scene.fog = new T.Fog(DARK, 7, 26);
	var ENV = 0.1;
	var pmrem = new T.PMREMGenerator(renderer);
	scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
	pmrem.dispose();

	/* Gloomy cave light, all of it from Rust's own fixtures: a lantern beside the
		hero and work-light stands on the loading area. */
	scene.add(new T.HemisphereLight(0xffd070, 0x3a2408, 0.2));

	var haloTex = (function () {
		var c = K.canvas();
		c.width = c.height = 128;
		var x = c.getContext('2d');
		var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
		g.addColorStop(0, 'rgba(255,255,255,1)');
		g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
		g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
		g.addColorStop(1, 'rgba(255,255,255,0)');
		x.fillStyle = g;
		x.fillRect(0, 0, 128, 128);
		return new T.CanvasTexture(c);
	})();
	function halo(parent, x, y, z, size, color, op) {
		var s = new T.Sprite(
			new T.SpriteMaterial({
				map: haloTex,
				color: color,
				transparent: true,
				opacity: op,
				blending: T.AdditiveBlending,
				depthWrite: false,
				fog: false
			})
		);
		s.position.set(x, y, z);
		s.scale.setScalar(size);
		parent.add(s);
		return s;
	}
	function spot(color, intensity, dist, angle, from, to, shadow) {
		var l = new T.SpotLight(color, intensity, dist, angle, 0.7, 1.4);
		l.position.set(from[0], from[1], from[2]);
		l.target.position.set(to[0], to[1], to[2]);
		scene.add(l.target);
		if (shadow) {
			l.castShadow = true;
			l.shadow.mapSize.set(shadow, shadow);
			l.shadow.camera.near = 0.3;
			l.shadow.camera.far = dist;
			l.shadow.bias = -0.0008;
			l.shadow.normalBias = 0.03;
		}
		scene.add(l);
		return l;
	}

	/* lantern on the crate beside the hero */
	var LAMP = [-0.82, 0.6, -0.12];
	var lampGroup = new T.Group();
	lampGroup.position.set(LAMP[0], LAMP[1], LAMP[2]);
	scene.add(lampGroup);
	var lamp = new T.PointLight(0xffb030, 1.6, 8, 2);
	lamp.position.set(0, 0.22, 0);
	lampGroup.add(lamp);
	var lampKey = spot(
		0xffbc48,
		3.4,
		9,
		1.05,
		[LAMP[0], LAMP[1] + 0.3, LAMP[2]],
		[0.3, 0.95, -0.3],
		1024
	);
	var lampHalo = halo(lampGroup, 0, 0.2, 0, 0.75, 0xffb030, 0.85);
	lampKey.shadow.autoUpdate = false;
	/* the flame: drawn live so it licks, sways and breaks up at the tip like burning oil */
	var flame = new T.Mesh(
		new T.PlaneGeometry(0.11, 0.115).translate(0, 0.0575, 0),
		new T.ShaderMaterial({
			uniforms: { time: { value: 0 }, gain: { value: 1.25 } },
			vertexShader:
				'varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}',
			fragmentShader: [
				'uniform float time;',
				'uniform float gain;',
				'varying vec2 vUv;',
				'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
				'float noise(vec2 p) {',
				'  vec2 i = floor(p); vec2 f = fract(p);',
				'  f = f * f * (3.0 - 2.0 * f);',
				'  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);',
				'}',
				'float fbm(vec2 p) {',
				'  float a = 0.5; float v = 0.0;',
				'  for (int k = 0; k < 4; k++) { v += a * noise(p); p *= 2.03; a *= 0.5; }',
				'  return v;',
				'}',
				'void main() {',
				'  float y = vUv.y;',
				'  float x = vUv.x - 0.5;',
				/* the body leans and wavers more the higher it gets */
				'  x += (fbm(vec2(x * 3.0 + 4.0, y * 2.4 - time * 2.2)) - 0.5) * 0.42 * y + sin(time * 6.3 + y * 5.0) * 0.03 * y;',
				/* teardrop: round at the wick, drawn to a point */
				'  float w = 0.36 * pow(max(1.0 - y, 0.0), 0.8) * sqrt(smoothstep(0.0, 0.16, y)) + 0.001;',
				'  float body = 1.0 - abs(x) / w;',
				/* rising gaps eat into the upper flame so the tip splits and flickers */
				'  float f = body - y * y * (0.2 + 1.7 * fbm(vec2(x * 7.0, y * 3.6 - time * 3.4)));',
				'  float a = smoothstep(0.0, 0.3, f);',
				'  vec3 col = mix(vec3(1.0, 0.25, 0.02), vec3(1.0, 0.62, 0.12), smoothstep(0.05, 0.45, f));',
				'  col = mix(col, vec3(1.0, 0.95, 0.72), smoothstep(0.45, 0.9, f));',
				'  col = mix(col, vec3(0.2, 0.42, 1.0), (1.0 - smoothstep(0.02, 0.13, y)) * 0.55);',
				'  gl_FragColor = vec4(col * gain, a);',
				'}'
			].join('\n'),
			transparent: true,
			blending: T.AdditiveBlending,
			depthWrite: false,
			depthTest: false,
			fog: false,
			side: T.DoubleSide
		})
	);
	flame.position.set(0, 0.16, 0);
	flame.renderOrder = 3;
	flame.frustumCulled = false;
	lampGroup.add(flame);

	/* Fallback floor in case the cave mesh has gaps */
	var floor = new T.Mesh(
		new T.PlaneGeometry(120, 120),
		new T.MeshStandardMaterial({ color: 0x1b1814, roughness: 1, envMapIntensity: 0 })
	);
	floor.rotation.x = -Math.PI / 2;
	floor.position.y = -1.5;
	floor.receiveShadow = true;
	scene.add(floor);

	/* The cave floor is uneven: once the cave has loaded, everything registered
		with seat() is dropped onto the floor beneath it. */
	var caveRoot = null;
	var seats = [];
	var ray = new T.Raycaster();
	var DOWN = new T.Vector3(0, -1, 0);
	function floorAt(x, z) {
		if (!caveRoot) return 0;
		ray.set(new T.Vector3(x, 3.2, z), DOWN);
		ray.far = 12;
		var hit = ray.intersectObject(caveRoot, true);
		return hit.length ? hit[0].point.y : 0;
	}
	function floorNear(x, z, spread) {
		if (!spread) return floorAt(x, z);
		var lo = Infinity;
		for (var a = 0; a < 6; a++) {
			lo = Math.min(
				lo,
				floorAt(x + Math.cos(a * 1.047) * spread, z + Math.sin(a * 1.047) * spread)
			);
		}
		return lo;
	}
	var hooks = [];
	/* Rust's cave material: base rock with flat rock, sand and gravel layered on by the
		blend weights stored on the mesh (second colour set). */
	var LAYERS = ['rock_flat', 'sand', 'gravel'];
	function caveBlend(mesh) {
		var g = mesh.geometry;
		var wAttr = g.attributes.color_1 || g.attributes._color_1;
		if (!wAttr || !K.hasTex('rr_sand_bc_1024.webp')) return;
		g.setAttribute('blendW', wAttr);
		var mat = mesh.material;
		mat.vertexColors = false;
		var u = {};
		for (var i = 0; i < 3; i++) {
			u['tL' + (i + 1)] = { value: K.tex('rr_' + LAYERS[i] + '_bc_1024.webp', { srgb: true }) };
			u['nL' + (i + 1)] = { value: K.tex('rr_' + LAYERS[i] + '_nrm_512.webp') };
			u['nL' + (i + 1)].value.anisotropy = 8;
		}
		mat.onBeforeCompile = function (sh) {
			for (var k in u) sh.uniforms[k] = u[k];
			sh.vertexShader = sh.vertexShader
				.replace(
					'#include <common>',
					'#include <common>\nattribute vec4 blendW;\nvarying vec3 vBlend;'
				)
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlend = blendW.rgb;');
			sh.fragmentShader = sh.fragmentShader
				.replace(
					'#include <common>',
					'#include <common>\nvarying vec3 vBlend;\nuniform sampler2D tL1;\nuniform sampler2D tL2;\nuniform sampler2D tL3;\nuniform sampler2D nL1;\nuniform sampler2D nL2;\nuniform sampler2D nL3;'
				)
				.replace(
					'#include <map_fragment>',
					[
						'float bw1 = clamp(pow(max(vBlend.r, 0.0) * 1.5, 3.9), 0.0, 1.0);',
						'float bw2 = clamp(vBlend.g * 5.96, 0.0, 1.0);',
						'float bw3 = smoothstep(0.08, 0.22, vBlend.b);',
						'vec4 layered = texture2D(map, vMapUv);',
						'layered.rgb = mix(layered.rgb, texture2D(tL1, vMapUv).rgb, bw1);',
						'layered.rgb = mix(layered.rgb, texture2D(tL2, vMapUv).rgb * 0.9, bw2);',
						'layered.rgb = mix(layered.rgb, texture2D(tL3, vMapUv).rgb, bw3);',
						'diffuseColor *= layered;'
					].join('\n')
				)
				.replace(
					'#include <normal_fragment_maps>',
					[
						'vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;',
						'mapN = mix(mapN, texture2D(nL1, vNormalMapUv).xyz * 2.0 - 1.0, bw1);',
						'mapN = mix(mapN, texture2D(nL2, vNormalMapUv).xyz * 2.0 - 1.0, bw2);',
						'mapN = mix(mapN, texture2D(nL3, vNormalMapUv).xyz * 2.0 - 1.0, bw3);',
						'mapN.xy *= normalScale;',
						'normal = normalize(tbn * mapN);'
					].join('\n')
				);
		};
		mat.needsUpdate = true;
	}
	/* a shadow that stays dark across most of its width and only softens at the rim */
	var shadeTex = (function () {
		var c = K.canvas();
		c.width = c.height = 128;
		var x = c.getContext('2d');
		var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
		g.addColorStop(0, 'rgba(255,255,255,1)');
		g.addColorStop(0.55, 'rgba(255,255,255,0.9)');
		g.addColorStop(0.82, 'rgba(255,255,255,0.35)');
		g.addColorStop(1, 'rgba(255,255,255,0)');
		x.fillStyle = g;
		x.fillRect(0, 0, 128, 128);
		return new T.CanvasTexture(c);
	})();
	var ctx = {
		floorAt: floorAt,
		/* a soft dark patch on the ground under something, so it reads as standing there */
		shade: function (parent, x, y, z, wide, deep, strength) {
			var m = new T.Mesh(
				new T.PlaneGeometry(1, 1),
				new T.MeshBasicMaterial({
					map: shadeTex,
					color: 0x000000,
					transparent: true,
					opacity: strength,
					depthWrite: false
				})
			);
			m.rotation.x = -Math.PI / 2;
			m.position.set(x, y, z);
			m.scale.set(wide, deep, 1);
			m.renderOrder = 1;
			parent.add(m);
			return m;
		},
		caveBlend: caveBlend,
		onCave: function (fn) {
			if (caveRoot) fn(caveRoot);
			else hooks.push(fn);
		},
		seat: function (obj, x, z, spread) {
			if (caveRoot) obj.position.y += floorNear(x, z, spread);
			else seats.push([obj, x, z, spread]);
		},
		caveReady: function (root) {
			root.updateWorldMatrix(true, true);
			/* Thousands of rays are cast at the cave to seat things on its floor and string the
			   cable along its wall. An index of its triangles makes each one near instant. */
			root.traverse(function (m) {
				if (!m.isMesh) return;
				/* indirect: the mesh itself is left as it is, since its overlapping faces rely on their order */
				m.geometry.boundsTree = new MeshBVH(m.geometry, { indirect: true });
				m.raycast = acceleratedRaycast;
			});
			caveRoot = root;
			/* put the cave floor under the hero at y = 0 */
			root.position.y -= floorAt(0.2, -0.3);
			root.updateWorldMatrix(true, true);
			for (var q = 0; q < seats.length; q++)
				seats[q][0].position.y += floorNear(seats[q][1], seats[q][2], seats[q][3]);
			seats.length = 0;
			for (var hk = 0; hk < hooks.length; hk++) hooks[hk](root);
			hooks.length = 0;
			K.shadowDirty = true;
		}
	};

	/* Models extracted from the game are in centimetres. */
	function prop(name, x, y, z, rotY, scale, extra) {
		var o = { pos: [x, y, z], rotY: rotY || 0, scale: (scale || 1) * 100, env: ENV };
		if (extra) for (var k in extra) o[k] = extra[k];
		var user = o.done;
		o.done = function (root, g) {
			if (o.ground !== false) {
				root.updateWorldMatrix(true, true);
				var box = new T.Box3().setFromObject(root);
				if (isFinite(box.min.y)) root.position.y += y - box.min.y;
				ctx.seat(root, x, z, o.sink ? 0.5 : 0);
			}
			if (user) user(root, g);
		};
		K.place(scene, name, o);
	}

	/* The cave shell and the truck with its load */
	buildSet(scene, prop, ENV, ctx);

	/* Hero's corner: loot crate seat, elite crate with the lantern on it */
	var SEAT = 0.6;
	prop('WoodenCrate2', 0, 0, 0, 0.12, 1, {
		done: function (root) {
			ctx.onCave(function () {
				root.updateWorldMatrix(true, true);
				var cb = new T.Box3().setFromObject(root);
				/* stand the lantern on the lid, clear of its edges */
				var lx = Math.max(cb.min.x + 0.24, Math.min(cb.max.x - 0.24, LAMP[0]));
				var lz = Math.max(cb.min.z + 0.24, Math.min(cb.max.z - 0.24, LAMP[2]));
				lampGroup.position.set(lx, cb.max.y, lz);
				lampKey.position.set(lx, cb.max.y + 0.3, lz);
				K.shadowDirty = true;
			});
		}
	});
	prop('EliteCrate', 1.7, 0, 0.7, -0.5, 1);
	/* Kick gems scattered on that crate's lid, each laid by hand: position, quaternion, scale */
	var GEMS = [
		[1.6987, 0.705, 0.6997, 0.3689, 0.1876, 0.0449, 0.9093, 60],
		[1.8538, 0.7119, 0.7977, -0.1376, 0.7364, 0.333, 0.5727, 54],
		[1.5536, 0.7154, 0.8176, 0.2114, -0.8433, 0.3201, 0.3764, 63],
		[1.746, 0.7098, 0.5309, -0.0615, 0.9006, 0.3856, 0.1908, 51],
		[1.5769, 0.7121, 0.6015, 0.2673, -0.3914, 0.2368, 0.8481, 57],
		[1.9248, 0.709, 0.6051, -0.3241, 0.4528, 0.1728, 0.8124, 48],
		[1.6952, 0.7091, 0.8411, 0.1792, -0.9133, -0.3178, 0.181, 54]
	];
	for (var gi = 0; gi < GEMS.length; gi++) {
		(function (gd) {
			K.place(scene, 'KickGems', {
				env: 0.6,
				scale: gd[7],
				pos: gd,
				done: function (gr) {
					gr.quaternion.fromArray(gd, 3);
					gr.traverse(function (m) {
						if (m.isMesh && m.material) {
							m.material.emissive = new T.Color(0x53fc18);
							m.material.emissiveIntensity = 0.25;
							if (m.material.map) m.material.emissiveMap = m.material.map;
						}
					});
				}
			});
		})(GEMS[gi]);
	}
	K.place(lampGroup, 'lantern', {
		env: ENV,
		scale: 100,
		done: function (root) {
			/* the model's origin is not at its base: rest the base on the group's origin */
			lampGroup.updateWorldMatrix(true, true);
			var lb = new T.Box3().setFromObject(root);
			if (!isFinite(lb.min.y)) return;
			root.position.x -= (lb.min.x + lb.max.x) / 2 - lampGroup.position.x;
			root.position.y -= lb.min.y - lampGroup.position.y;
			root.position.z -= (lb.min.z + lb.max.z) / 2 - lampGroup.position.z;
			var lh = lb.max.y - lb.min.y;
			lamp.position.y = lh * 0.45;
			lampHalo.position.y = lh * 0.45;
			flame.position.y = lh * 0.33;
		}
	});

	/* Red bulkhead lights along the back wall, strung on one sagging cable that is fed
		from a generator standing on the cave floor. Each entry: x and height to mount at;
		the wall behind that spot is found by casting toward the back of the cave. */
	var TARGET = [0.2, 1.08, -0.1];
	var CAM = [-1.5, 0.2, -3.25];
	var SIDESTEP = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9];
	var WALL = [
		[9.0, 3.0],
		[7.0, 3.3],
		[4.6, 3.1],
		[1.8, 3.4],
		[-0.8, 3.1]
	];
	var GEN = [7.3, 11.6, 2.4];
	var RED = 0xff2414;
	var RED_POWER = 2.0;
	var redLights = [];
	var redGlows = [];
	var cableMat = new T.MeshStandardMaterial({
		color: 0x0d0c0b,
		roughness: 0.75,
		metalness: 0,
		envMapIntensity: ENV
	});
	function cable(points, radius) {
		var curve = new T.CatmullRomCurve3(points, false, 'centripetal');
		var m = new T.Mesh(
			new T.TubeGeometry(curve, points.length * 10, radius || 0.016, 6, false),
			cableMat
		);
		m.receiveShadow = true;
		scene.add(m);
	}
	/* keep a point of cable in front of the rock: the wall bulges, and a straight run would dip into it.
		The rock is probed around the point as well as behind it, then once more along the camera's
		line of sight so a bulge to one side cannot swallow the cable either. */
	var INTO = new T.Vector3(0, 0, 1);
	var EYE = new T.Vector3(TARGET[0] + CAM[0], TARGET[1] + CAM[1], TARGET[2] + CAM[2]);
	var PROBE = [
		[0, 0],
		[0.12, 0],
		[-0.12, 0],
		[0, 0.12],
		[0, -0.12]
	];
	function clearOf(p, gap) {
		for (var i = 0; i < PROBE.length; i++) {
			ray.set(new T.Vector3(p.x + PROBE[i][0], p.y + PROBE[i][1], 9.5), INTO);
			ray.far = 30;
			var h = ray.intersectObject(caveRoot, true)[0];
			if (h && h.point.z - gap < p.z) p.z = h.point.z - gap;
		}
		return inSight(p, gap);
	}
	/* if a fold of rock just in front hides the point from the camera, bring it round to the near side */
	function inSight(p, gap) {
		var see = p.clone().sub(EYE);
		var far = see.length();
		see.normalize();
		ray.set(EYE, see);
		ray.far = far;
		var block = ray.intersectObject(caveRoot, true)[0];
		if (block && far - block.distance < 0.4) p.copy(EYE).addScaledVector(see, block.distance - gap);
		return p;
	}
	/* points along a cable hanging between two fixings */
	function hang(a, b, drop) {
		var pts = [];
		for (var i = 0; i <= 20; i++) {
			var k = i / 20;
			var p = a.clone().lerp(b, k);
			p.y -= drop * 4 * k * (1 - k);
			/* clear of the rock in mid-span, but drawn back in to meet each lamp where it hangs */
			var raw = p.clone();
			var ease = Math.min(1, Math.min(k, 1 - k) / 0.22);
			pts.push(inSight(raw.lerp(clearOf(p, 0.07), ease * ease * (3 - 2 * ease)), 0.05));
		}
		return pts;
	}
	prop('generator', GEN[0], 0, GEN[1], GEN[2], 1, {
		done: function (gen) {
			ctx.onCave(function () {
				gen.updateWorldMatrix(true, true);
				var gb = new T.Box3().setFromObject(gen);
				var hi = -Infinity;
				for (var cx = 0; cx <= 2; cx++) {
					for (var cz = 0; cz <= 2; cz++)
						hi = Math.max(
							hi,
							floorAt(
								gb.min.x + ((gb.max.x - gb.min.x) * cx) / 2,
								gb.min.z + ((gb.max.z - gb.min.z) * cz) / 2
							)
						);
				}
				gen.position.y += hi + 0.01 - gb.min.y;
				K.shadowDirty = true;
			});
		}
	});
	ctx.onCave(function (root) {
		var fix = [];
		var hung = 0;
		var lamps = 0;
		function string() {
			var q;
			for (q = 0; q < fix.length - 1; q++)
				cable(hang(fix[q], fix[q + 1], 0.22 + 0.1 * fix[q].distanceTo(fix[q + 1])));
			feed();
			K.shadowDirty = true;
		}
		for (var q = 0; q < WALL.length; q++) {
			var d = new T.Vector3(0, 0, 1);
			var hit = null;
			var out = null;
			var best = -2;
			/* try the spot asked for, then a little to either side, and keep the first that faces the camera well */
			for (var tr = 0; tr < SIDESTEP.length && best < 0.8; tr++) {
				ray.set(new T.Vector3(WALL[q][0] + SIDESTEP[tr], WALL[q][1], 9.5), d);
				ray.far = 30;
				var h = ray.intersectObject(root, true)[0];
				if (!h) continue;
				var n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
				if (n.dot(d) > 0) n.negate();
				var o = new T.Vector3(n.x, 0, n.z);
				if (o.lengthSq() < 0.01) o.set(0, 0, -1);
				o.normalize();
				var facing = o.dot(new T.Vector3(EYE.x - h.point.x, 0, EYE.z - h.point.z).normalize());
				if (facing > best) {
					best = facing;
					hit = h;
					out = o;
				}
			}
			if (!hit) continue;
			var g = new T.Group();
			g.position.copy(hit.point).addScaledVector(out, 0.04);
			g.lookAt(g.position.clone().add(out));
			scene.add(g);
			var slot = fix.length;
			lamps++;
			fix.push(g.position.clone());
			(function (g, slot) {
				K.place(g, 'walllamp', {
					env: ENV,
					scale: 100,
					cast: false,
					done: function (lamp) {
						/* the cable meets the lamp at the top of its housing */
						g.updateWorldMatrix(true, true);
						var lb = new T.Box3().setFromObject(lamp);
						if (isFinite(lb.max.y))
							fix[slot].set((lb.min.x + lb.max.x) / 2, lb.max.y - 0.015, (lb.min.z + lb.max.z) / 2);
						if (++hung === lamps) string();
						lamp.traverse(function (m) {
							if (m.isMesh && m.material && /opacity/i.test(m.material.name)) {
								m.material = m.material.clone();
								m.material.color.setHex(0x7a140c);
								m.material.emissive = new T.Color(RED);
								m.material.emissiveMap = null;
								m.material.emissiveIntensity = 2.4;
							}
						});
					}
				});
			})(g, slot);
			var pl = new T.PointLight(RED, RED_POWER, 9, 2);
			pl.position.set(0, -0.05, 0.4);
			g.add(pl);
			redLights.push(pl);
			redGlows.push(halo(g, 0, 0, 0.2, 0.8, RED, 0.8));
		}
		/* the feed: out of the generator, across the floor to the wall, then up to the nearest light */
		function feed() {
			var near = 0;
			var q;
			for (q = 1; q < fix.length; q++)
				if (Math.abs(fix[q].x - GEN[0]) < Math.abs(fix[near].x - GEN[0])) near = q;
			if (fix.length) {
				var gy = floorAt(GEN[0], GEN[1]);
				var run = [
					new T.Vector3(GEN[0], gy + 0.4, GEN[1] + 0.25),
					new T.Vector3(GEN[0] + 0.05, gy + 0.05, GEN[1] + 0.7)
				];
				var fx = fix[near].x + 0.05;
				var wz = clearOf(new T.Vector3(fx, gy + 0.3, 30), 0.3).z;
				for (var st = 1; st <= 4; st++) {
					var kx = GEN[0] + ((fx - GEN[0]) * st) / 4 + (st === 2 ? 0.25 : st === 3 ? -0.12 : 0);
					var kz = GEN[1] + 0.7 + ((wz - GEN[1] - 0.7) * st) / 4;
					var kp = clearOf(new T.Vector3(kx, 0, kz), 0.3);
					kp.y = floorAt(kp.x, kp.z) + 0.03;
					run.push(kp);
				}
				var top = fix[near].y;
				var base = run[run.length - 1].y;
				for (var up = 1; up <= 6; up++)
					run.push(clearOf(new T.Vector3(fx, base + ((top - base) * up) / 7, 30), 0.05));
				run.push(fix[near].clone());
				cable(run, 0.02);
			}
		}
		K.shadowDirty = true;
	});

	/* A long prop (launcher, rocket) set by its own axis: where its tail rests, which way its
		nose points, and how far it is rolled over. One lying down follows the slope of the sand
		under it; every one is then lowered until it touches, with a soft shadow where it rests. */
	var UPY = new T.Vector3(0, 1, 0);
	var restMat = new T.MeshBasicMaterial({
		map: haloTex,
		color: 0x000000,
		transparent: true,
		opacity: 0.6,
		depthWrite: false
	});
	var restGeo = new T.PlaneGeometry(1, 1);
	/* how far out the pallet (boxes, deck or cloth) reaches at a given height and depth, seen from its left */
	var FROM_LEFT = new T.Vector3(-1, 0, 0);
	function palletSide(x, y, z) {
		ray.set(new T.Vector3(x + 1.6, y, z), FROM_LEFT);
		ray.far = 4;
		var h = ray.intersectObject(ctx.pallet, true)[0];
		return h ? h.point.x : null;
	}
	function stick(name, at, dir, roll, size, leans) {
		if (leans && !ctx.pallet) {
			K.wait(function () {
				stick(name, at, dir, roll, size, leans);
			}, 120);
			return;
		}
		var pivot = new T.Group();
		scene.add(pivot);
		K.place(pivot, name, {
			env: ENV,
			scale: 100 * (size || 1),
			done: function (model) {
				pivot.updateWorldMatrix(true, true);
				var b = new T.Box3().setFromObject(model);
				var sz = b.getSize(new T.Vector3());
				var long = sz.x > sz.y && sz.x > sz.z ? 'x' : sz.y > sz.z ? 'y' : 'z';
				var len = sz[long];
				var inner = new T.Group();
				pivot.add(inner);
				inner.add(model);
				model.position.sub(b.getCenter(new T.Vector3()));
				if (long === 'x') inner.rotation.z = Math.PI / 2;
				else if (long === 'z') inner.rotation.x = -Math.PI / 2;
				inner.position.y = len / 2;
				var dv = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
				var lying = Math.abs(dv.y) < 0.2;
				if (leans) {
					/* stand the tail clear of the pallet's deck, then tip the prop over until its top meets the side */
					ctx.pallet.updateWorldMatrix(true, true);
					var thick = (sz.x + sz.y + sz.z - len) / 4;
					var f0 = floorAt(at[0], at[2]);
					var deck = palletSide(at[0], f0 + 0.08, at[2]);
					var bx = (deck == null ? at[0] - thick : deck) + thick + 0.04;
					var tip = 0.3;
					for (var an = 0.12; an < 1.0; an += 0.02) {
						var side = palletSide(bx, f0 + len * Math.cos(an) * 0.96, at[2]);
						if (side != null && bx - len * Math.sin(an) - thick * Math.cos(an) <= side + 0.012) {
							tip = an;
							break;
						}
					}
					at = [bx, at[1], at[2]];
					dv.set(-Math.sin(tip), Math.cos(tip), dir[2] * 0.3).normalize();
				}
				var y0 = floorAt(at[0], at[2]);
				var y1 = y0;
				if (lying) {
					y1 = floorAt(at[0] + dv.x * len, at[2] + dv.z * len);
					dv.y = (y1 - y0) / len;
					dv.normalize();
				}
				pivot.quaternion.setFromUnitVectors(UPY, dv);
				pivot.rotateY(roll || 0);
				pivot.position.set(at[0], y0, at[2]);
				pivot.updateWorldMatrix(true, true);
				/* measured from the mesh itself: a tilted prop's loose bounding box would leave it hovering */
				var wb = new T.Box3().setFromObject(pivot, true);
				pivot.position.y += Math.min(y0, y1) - wb.min.y + (at[1] || 0);
				var rest = new T.Mesh(restGeo, restMat);
				rest.rotation.order = 'YXZ';
				rest.rotation.x = -Math.PI / 2;
				rest.renderOrder = 1;
				if (lying) {
					rest.rotation.y = Math.atan2(-dv.z, dv.x);
					rest.scale.set(len * 1.25, (wb.max.y - wb.min.y) * 2.6, 1);
					rest.position.set(
						at[0] + (dv.x * len) / 2,
						(y0 + y1) / 2 + 0.012,
						at[2] + (dv.z * len) / 2
					);
				} else {
					rest.scale.set(0.34, 0.34, 1);
					rest.position.set(at[0], y0 + 0.012, at[2]);
				}
				scene.add(rest);
				K.shadowDirty = true;
			}
		});
	}
	/* the launcher leans on the left side of the covered pallet with rockets propped beside it;
		more lie spread over the sand in front, none touching another */
	var STICKS = [
		['rocketlauncher', [-1.08, 0, 4.72], [-0.36, 0.93, 0.06], 0.6, 1, true],
		['rocket_hv', [-1.28, 0, 4.22], [-0.45, 0.89, 0.08], 2.1, 1, true],
		['rocket', [-1.3, 0, 5.18], [-0.42, 0.9, 0.04], 0.3, 1.7, true],
		['rocket', [-1.32, 0, 5.56], [-0.4, 0.91, -0.06], 1.4, 1.7, true],
		['rocket_hv', [-0.9, 0, 2.9], [0.9, 0, 0.44], 0.4, 1],
		['rocket', [-1.0, 0, 4.3], [0.6, 0, 0.8], 1.1, 1.7],
		['rocket', [-0.75, 0, 3.7], [1, 0, -0.1], 2.6, 1.7],
		['rocket_hv', [-1.45, 0, 2.45], [0.95, 0, -0.3], 0, 1],
		['rocket', [-1.4, 0, 3.6], [0.3, 0, -0.95], 0.8, 1.7]
	];

	ctx.onCave(function () {
		for (var sk = 0; sk < STICKS.length; sk++) stick.apply(null, STICKS[sk]);
	});

	/* Characters. Bones are posed with world-axis rotations from the rest pose,
		in character space (facing +Z, left side +X) before the root is turned. */
	var AX = { x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 1, 0), z: new T.Vector3(0, 0, 1) };
	var qTmp = new T.Quaternion();
	var vTmp = new T.Vector3();
	function character(model, o) {
		var c = { bones: {}, rest: {}, restAt: {}, holder: new T.Group(), ready: false };
		c.holder.position.set(o.pos[0], o.pos[1], o.pos[2]);
		c.holder.rotation.y = o.rotY || 0;
		scene.add(c.holder);
		K.place(c.holder, model, {
			env: ENV,
			scale: 100,
			done: function (root) {
				root.traverse(function (b) {
					if (b.isBone) {
						c.bones[b.name] = b;
						c.rest[b.name] = b.quaternion.clone();
						c.restAt[b.name] = b.position.clone();
					}
				});
				c.ready = true;
			}
		});
		return c;
	}
	function applyPose(c, steps) {
		if (!c.ready) return;
		var hy = c.holder.rotation.y;
		c.holder.rotation.y = 0;
		c.holder.updateWorldMatrix(true, true);
		for (var name in c.rest) {
			c.bones[name].quaternion.copy(c.rest[name]);
			c.bones[name].position.copy(c.restAt[name]);
		}
		c.holder.updateWorldMatrix(false, true);
		for (var s = 0; s < steps.length; s++) {
			var b = c.bones[steps[s][0]];
			if (!b || !steps[s][2]) continue;
			K.rotWorld(b, qTmp.setFromAxisAngle(AX[steps[s][1]], steps[s][2]));
		}
		c.holder.rotation.y = hy;
		c.holder.updateWorldMatrix(true, true);
	}
	/* A point given in character space (x left, y up from the feet origin, z forward) in world space */
	function charPoint(c, x, y, z, out) {
		return out.set(x, y, z).applyAxisAngle(AX.y, c.holder.rotation.y).add(c.holder.position);
	}

	var HERO = [0.2, SEAT - 0.86, -0.36];
	var CAMDIR = Math.atan2(-1.9 - HERO[0], -3.4 - HERO[2]);
	var hero = character('KickHazmat', { pos: HERO, rotY: CAMDIR + 0.28 });
	var PI = Math.PI;
	var tgt = new T.Vector3();
	var qA = new T.Quaternion();
	var qB = new T.Quaternion();
	var qC = new T.Quaternion();
	function setWorldQ(bone, q) {
		bone.parent.getWorldQuaternion(qC);
		bone.quaternion.copy(qC.invert().multiply(q));
		bone.updateWorldMatrix(false, true);
	}
	/* Hand-set finishing of a pose, applied on top of the posed and animated skeleton.
		Each entry: bone, a world-space turn (quaternion), and for a few bones a world-space
		nudge. Parents come before their children. */
	function retouch(c, list) {
		var i, b;
		for (i = 0; i < list.length; i++) {
			b = c.bones[list[i][0]];
			if (b) b.getWorldQuaternion(list[i].was || (list[i].was = new T.Quaternion()));
		}
		for (i = 0; i < list.length; i++) {
			var e = list[i];
			b = c.bones[e[0]];
			if (!b) continue;
			setWorldQ(b, qA.set(e[1], e[2], e[3], e[4]).multiply(e.was));
			if (e.length > 5) {
				b.getWorldPosition(vTmp);
				vTmp.x += e[5];
				vTmp.y += e[6];
				vTmp.z += e[7];
				b.position.copy(b.parent.worldToLocal(vTmp));
				b.updateWorldMatrix(false, true);
			}
		}
	}
	/* Close a hand's fingers up: the index, ring and little fingers are swung at the knuckle
		toward the line of the middle finger, so the four lie side by side instead of fanning apart. */
	var SIDE_FINGERS = ['index', 'ring', 'little'];
	var fMid = new T.Vector3();
	var fDir = new T.Vector3();
	var fTo = new T.Vector3();
	var fAt = new T.Vector3();
	function together(c, pre, much) {
		var m1 = c.bones[pre + 'middle1'];
		var m2 = c.bones[pre + 'middle2'];
		if (!m1 || !m2) return;
		m2.getWorldPosition(fMid).sub(m1.getWorldPosition(fAt)).normalize();
		for (var sf = 0; sf < 3; sf++) {
			var b1 = c.bones[pre + SIDE_FINGERS[sf] + '1'];
			var b2 = c.bones[pre + SIDE_FINGERS[sf] + '2'];
			if (!b1 || !b2) continue;
			b2.getWorldPosition(fDir).sub(b1.getWorldPosition(fAt)).normalize();
			fTo.copy(fDir).lerp(fMid, much).normalize();
			K.rotWorld(b1, qB.setFromUnitVectors(fDir, fTo));
		}
		/* and the thumb is brought in alongside them, part of the way */
		var t1 = c.bones[pre + 'thumb1'];
		var t2 = c.bones[pre + 'thumb2'];
		var t3 = c.bones[pre + 'thumb3'];
		if (t1 && t2 && t3) {
			t3.getWorldPosition(fDir).sub(t2.getWorldPosition(fAt)).normalize();
			fTo
				.copy(fDir)
				.lerp(fMid, much * 0.55)
				.normalize();
			K.rotWorld(t1, qB.setFromUnitVectors(fDir, fTo));
		}
	}

	var HERO_TOUCH = [
		['l_upperarm', -0.06669, 0.1023, -0.11191, 0.98619],
		['r_upperarm', 0.02345, -0.04271, 0.04201, 0.99793],
		['l_forearm', 0.02763, 0.0439, -0.05189, 0.9973],
		['l_upperarm_twist_02', 0.01815, 0.06695, -0.00682, 0.99757],
		['r_forearm', -0.03759, -0.02255, -0.04052, 0.99822],
		['l_hand', -0.28358, 0.039, -0.10949, 0.95188],
		['r_hand', -0.06669, -0.01741, -0.09755, 0.99284],
		['l_middle1', -0.42332, -0.00682, -0.05124, 0.90451],
		['l_ring1', -0.25189, 0.01996, -0.0354, 0.9669],
		['l_index2', -0.16901, -0.02606, 0.14243, 0.97492],
		['l_middle2', -0.46427, 0.00236, -0.17365, 0.8685],
		['l_little2', -0.22618, 0.00514, 0.02203, 0.97382],
		['l_ring2', -0.07939, -0.07095, 0.31422, 0.94336],
		['l_index3', -0.11823, -0.05205, 0.2421, 0.96161]
	];
	/* the guard was also shifted as a whole: closer in to the truck and a touch higher */
	var GUARD_SHIFT = [0, 0, 0.1859];
	var GUARD_TOUCH = [
		['Hazmat_Suit', 0, 0, 0, 1, -0.0097, 0.0323, 0.0449],
		['l_hip', -0.11483, -0.00084, -0.03385, 0.99281],
		['r_hip', -0.14282, 0.0414, -0.13237, 0.97998],
		['spine2', -0.03948, -0.00966, -0.03177, 0.99867],
		['r_foot', -0.02475, 0.05691, -0.12648, 0.99003, 0.0042, 0.0289, -0.0091],
		['r_toe', -0.03102, 0.1098, -0.05395, 0.992],
		['l_upperarm', 0.06353, 0.1143, -0.20048, 0.97093],
		['r_upperarm', -0.21569, -0.14316, 0.12168, 0.95822],
		['l_forearm', 0.06341, 0.0093, 0.03521, 0.99732],
		['r_forearm', 0.05143, 0.0929, -0.19001, 0.97602, -0.0127, 0.0054, -0.0491],
		['l_hand', 0.29467, 0.29274, 0.25569, 0.87298, -0.0012, -0.0069, 0.0184],
		['r_hand', 0.15271, 0.40829, 0.78783, 0.43508]
	];

	/* rest-pose measurements used to plant a character's feet flat on the floor */
	function rig(c) {
		var hy = c.holder.rotation.y;
		c.holder.rotation.y = 0;
		for (var name in c.rest) c.bones[name].quaternion.copy(c.rest[name]);
		c.holder.updateWorldMatrix(true, true);
		var r = { q: [], lat: [], ankle: 0.1 };
		var names = ['l_foot', 'r_foot'];
		for (var i = 0; i < 2; i++) {
			var b = c.bones[names[i]];
			if (!b) return;
			var p = b.getWorldPosition(new T.Vector3());
			r.q.push(b.getWorldQuaternion(new T.Quaternion()));
			r.lat.push(p.x - c.holder.position.x);
			r.ankle = p.y - c.holder.position.y;
		}
		c.holder.rotation.y = hy;
		c.rig = r;
	}

	var FINGERS = ['index', 'middle', 'ring', 'little'];
	function curl(c, pre, ang, axis) {
		for (var fi = 0; fi < 4; fi++) {
			for (var j = 1; j <= 3; j++) {
				var fb = c.bones[pre + FINGERS[fi] + j];
				if (fb) fb.quaternion.multiply(qB.setFromAxisAngle(AX[axis], ang * (j === 1 ? 1 : 0.85)));
			}
		}
		for (var tj = 2; tj <= 3; tj++) {
			var tb = c.bones[pre + 'thumb' + tj];
			if (tb) tb.quaternion.multiply(qB.setFromAxisAngle(AX[axis], ang * 0.4));
		}
	}

	/* The guard: a scientist leaning back against the side of the pickup with an AK held low */
	var LEAN = { z: -1.95, out: 0.36, turn: 0.3 };
	var guard = character('Scientist', { pos: [0, 0, 6], rotY: 0 });
	var guardAt = { x: 0, z: 6, yaw: 0, floor: 0, set: false };
	function placeGuard() {
		var side = (ctx.truckHalf || 0.95) + LEAN.out;
		var c = Math.cos(TRUCK.rotY);
		var n = Math.sin(TRUCK.rotY);
		guardAt.x = TRUCK.pos[0] + side * c + LEAN.z * n;
		guardAt.z = TRUCK.pos[2] - side * n + LEAN.z * c;
		guardAt.yaw = Math.atan2(c, -n) + LEAN.turn;
		guardAt.floor = floorAt(guardAt.x, guardAt.z);
		guardAt.set = !!caveRoot;
	}
	var gun = new T.Group();
	guard.holder.add(gun);
	var GUN = {
		at: [0.0, 1.04, 0.27],
		tilt: -0.6,
		yaw: -0.2,
		grip: [-0.13, -0.07, 0],
		fore: [0.035, -0.13, 0]
	};
	K.place(gun, 'ak47', {
		env: ENV,
		scale: 100,
		done: function (root) {
			/* the rifle's final seating in his hands, set by hand */
			root.traverse(function (m) {
				if (m.isMesh) {
					m.position.set(-0.03703, -0.04233, -0.07859);
					m.quaternion.set(-0.03378, 0.16392, 0.11944, 0.97863);
				}
			});
		}
	});
	var blob = new T.Mesh(
		new T.PlaneGeometry(1, 1),
		new T.MeshBasicMaterial({
			map: haloTex,
			color: 0x000000,
			transparent: true,
			opacity: 0.5,
			depthWrite: false
		})
	);
	blob.rotation.x = -PI / 2;
	blob.scale.set(1.2, 1.0, 1);
	blob.renderOrder = 1;
	scene.add(blob);
	var frameN = 0;
	function tuneTex(tx, a) {
		if (tx && tx.anisotropy !== a) {
			tx.anisotropy = a;
			if (tx.image) tx.needsUpdate = true;
		}
	}

	var base = { pos: [0, 0, 0], shiftRight: -0.62, shiftUp: 0 };
	/* On a narrow screen the camera backs away to keep the scene in view, but the cave is
	   only so deep: it stops short of the rock behind it and widens its lens to make up the rest. */
	var CAM_LEN = Math.sqrt(CAM[0] * CAM[0] + CAM[1] * CAM[1] + CAM[2] * CAM[2]);
	var HALF_LENS = Math.tan((15 * Math.PI) / 180);
	var lastAspect = 0;
	function fit(aspect) {
		lastAspect = aspect;
		var k = Math.max(0, Math.min(1, (aspect - 0.7) / 0.8));
		var far = 1 + (1 - k) * 0.9;
		var reach = far;
		base.shiftRight = -0.62 * k;
		base.shiftUp = 0.9 * (1 - k);
		if (caveRoot) {
			var back = new T.Vector3(CAM[0], CAM[1], CAM[2]).normalize();
			var right = new T.Vector3().crossVectors(back, UPY).normalize().negate();
			var up = new T.Vector3().crossVectors(back, right).normalize();
			var from = new T.Vector3(TARGET[0], TARGET[1], TARGET[2])
				.addScaledVector(right, -base.shiftRight)
				.addScaledVector(up, -base.shiftUp);
			ray.set(from, back);
			ray.far = CAM_LEN * far + 1;
			var wall = ray.intersectObject(caveRoot, true)[0];
			if (wall && wall.distance - 0.6 < CAM_LEN * far)
				reach = Math.max(1, (wall.distance - 0.6) / CAM_LEN);
		}
		base.pos = [TARGET[0] + CAM[0] * reach, TARGET[1] + CAM[1] * reach, TARGET[2] + CAM[2] * reach];
		camera.fov = Math.min(70, (Math.atan((HALF_LENS * far) / reach) * 360) / Math.PI);
		camera.updateProjectionMatrix();
	}
	ctx.onCave(function () {
		if (lastAspect) fit(lastAspect);
	});

	return {
		shadowEvery: 3,
		frame: fit,
		update: function (t) {
			var sw = Math.sin(t * 0.13) * 0.03;
			var c = Math.cos(sw);
			var sn = Math.sin(sw);
			var dx = base.pos[0] - TARGET[0];
			var dz = base.pos[2] - TARGET[2];
			K.aim(
				camera,
				[
					TARGET[0] + dx * c - dz * sn,
					base.pos[1] + Math.sin(t * 0.21) * 0.03,
					TARGET[2] + dx * sn + dz * c
				],
				TARGET,
				base.shiftRight,
				base.shiftUp
			);

			/* hero: seated, arms crossed, one foot tapping, eyes on the camera */
			var breathe = Math.sin(t * 1.5) * 0.016;
			var tapOn = smooth((Math.sin(t * 0.37) + 0.75) * 3);
			var ph = (t * 2.7) % 1;
			var tap = (ph < 0.55 ? Math.sin((ph / 0.55) * Math.PI) : 0) * tapOn;
			applyPose(hero, [
				['spine1', 'x', 0.1 + breathe],
				['spine3', 'x', 0.05 + breathe],
				['neck', 'y', -0.2 + Math.sin(t * 0.33) * 0.05],
				['head', 'x', -0.06 + Math.sin(t * 0.21) * 0.03],
				['head', 'z', Math.sin(t * 0.17) * 0.04],
				['l_hip', 'x', -1.36],
				['l_hip', 'z', 0.24],
				['l_knee', 'x', 1.5],
				['r_hip', 'x', -1.3],
				['r_hip', 'z', -0.3],
				['r_knee', 'x', 1.38 - tap * 0.05],
				['r_foot', 'x', -0.34 * tap],
				['l_upperarm', 'z', -0.85],
				['l_upperarm', 'x', -0.45],
				['l_forearm', 'y', -1.3],
				['r_upperarm', 'z', 0.85],
				['r_upperarm', 'x', -0.45],
				['r_forearm', 'y', 1.3]
			]);
			if (hero.ready) {
				charPoint(hero, -0.1, 1.12 + breathe * 0.6, 0.21, tgt);
				K.reach(hero.bones.l_upperarm, hero.bones.l_forearm, hero.bones.l_hand, tgt);
				/* a third of the way down the left forearm from the elbow, on top of it */
				hero.bones.l_forearm.getWorldPosition(tgt);
				hero.bones.l_hand.getWorldPosition(vTmp);
				tgt.lerp(vTmp, 0.34);
				tgt.y += 0.05;
				tgt.x += Math.sin(hero.holder.rotation.y) * 0.035;
				tgt.z += Math.cos(hero.holder.rotation.y) * 0.035;
				K.reach(hero.bones.r_upperarm, hero.bones.r_forearm, hero.bones.r_hand, tgt);
				var wrap = 0.45;
				K.rotWorld(hero.bones.l_hand, qTmp.setFromAxisAngle(AX.y, -wrap));
				K.rotWorld(hero.bones.r_hand, qTmp.setFromAxisAngle(AX.y, wrap));
				retouch(hero, HERO_TOUCH);
				together(hero, 'r_', 1);
			}

			/* guard: leaning on the truck, rifle held low, breathing and looking around */
			if (guard.ready && !guard.rig) rig(guard);
			if (guard.rig) {
				if (!guardAt.set || K.shadowDirty) placeGuard();
				var gb = Math.sin(t * 1.3 + 1) * 0.012;
				var shift = Math.sin(t * 0.23) * 0.5 + 0.5;
				var look = Math.sin(t * 0.31) * 0.32 + Math.sin(t * 0.83) * 0.06;
				var lean = 0.2;
				guard.holder.position.set(
					guardAt.x,
					guardAt.floor - 0.02 - 0.98 * (1 - Math.cos(lean)),
					guardAt.z
				);
				guard.holder.rotation.y = guardAt.yaw;
				blob.position.set(guardAt.x, guardAt.floor + 0.02, guardAt.z);
				applyPose(guard, [
					['pelvis', 'x', -lean],
					['pelvis', 'z', 0.03 - shift * 0.02],
					['spine1', 'x', 0.02 + gb],
					['spine3', 'x', 0.03 + gb],
					['spine2', 'z', -0.03],
					['neck', 'y', look * 0.5],
					['head', 'y', look * 0.5],
					['head', 'x', 0.14 + Math.sin(t * 0.19) * 0.03],
					['l_hip', 'x', -0.4],
					['l_knee', 'x', 0.8],
					['r_hip', 'x', -0.4],
					['r_knee', 'x', 0.8],
					['l_upperarm', 'z', -0.75],
					['l_upperarm', 'x', -0.5],
					['l_forearm', 'x', -0.9],
					['r_upperarm', 'z', 0.75],
					['r_upperarm', 'x', -0.4],
					['r_forearm', 'x', -0.9]
				]);
				var gbn = guard.bones;
				/* feet flat on the floor in front of the truck: left planted, right a little further out */
				var fz = 0.98 * Math.sin(lean);
				var feet = [
					[0.02, fz - 0.02, 0.2],
					[-0.03, fz + 0.14, -0.3]
				];
				for (var gs = 0; gs < 2; gs++) {
					var gp = gs ? 'r_' : 'l_';
					charPoint(guard, guard.rig.lat[gs] + feet[gs][0], 0, feet[gs][1], tgt);
					tgt.y = guardAt.floor + guard.rig.ankle;
					K.reach(gbn[gp + 'hip'], gbn[gp + 'knee'], gbn[gp + 'foot'], tgt);
					if (gbn[gp + 'foot']) {
						qA.setFromAxisAngle(AX.y, guardAt.yaw + feet[gs][2]);
						setWorldQ(gbn[gp + 'foot'], qA.multiply(guard.rig.q[gs]));
					}
				}
				/* the rifle hangs across his front, muzzle down toward his left; both hands hold it */
				gun.position.set(GUN.at[0], GUN.at[1] + gb * 2, GUN.at[2]);
				qA.setFromAxisAngle(AX.z, GUN.tilt);
				qB.setFromAxisAngle(AX.y, GUN.yaw);
				gun.quaternion.copy(qA).multiply(qB);
				gun.updateWorldMatrix(true, true);
				gun.localToWorld(tgt.set(GUN.grip[0], GUN.grip[1], GUN.grip[2]));
				K.reach(gbn.r_upperarm, gbn.r_forearm, gbn.r_hand, tgt);
				gun.localToWorld(tgt.set(GUN.fore[0], GUN.fore[1], GUN.fore[2]));
				K.reach(gbn.l_upperarm, gbn.l_forearm, gbn.l_hand, tgt);
				/* turn each hand about its forearm: right palm to the front on the stock, left palm to the back on the magazine */
				curl(guard, 'r_', 1, 'z');
				curl(guard, 'l_', 1, 'z');
				var tw = [1.2, -1.2];
				for (var th = 0; th < 2; th++) {
					var hb = gbn[(th ? 'l_' : 'r_') + 'hand'];
					var fb = gbn[(th ? 'l_' : 'r_') + 'forearm'];
					if (!hb || !fb || !tw[th]) continue;
					hb.getWorldPosition(tgt);
					fb.getWorldPosition(vTmp);
					K.rotWorld(hb, qA.setFromAxisAngle(tgt.sub(vTmp).normalize(), tw[th]));
				}
				guard.holder.position.x += GUARD_SHIFT[0];
				guard.holder.position.y += GUARD_SHIFT[1];
				guard.holder.position.z += GUARD_SHIFT[2];
				guard.holder.updateWorldMatrix(false, true);
				blob.position.x += GUARD_SHIFT[0];
				blob.position.z += GUARD_SHIFT[2];
				retouch(guard, GUARD_TOUCH);
			}

			/* shadows: the hero barely moves, so his lantern shadow refreshes less often */
			frameN++;
			if (K.shadowDirty || frameN % 6 === 0 || frameN < 240) lampKey.shadow.needsUpdate = true;
			/* texture filtering: full strength only where the ground is seen edge-on */
			if (K.shadowDirty || frameN === 1) {
				scene.traverse(function (m) {
					var mat = m.material;
					if (!m.isMesh || !mat || Array.isArray(mat)) return;
					var hi = m.userData.cave ? 16 : 8;
					tuneTex(mat.map, hi);
					tuneTex(mat.normalMap, hi / 2);
					tuneTex(mat.roughnessMap, 4);
					tuneTex(mat.emissiveMap, 4);
				});
			}

			/* the red wall lights hum, each a little out of step with the next */
			for (var rl = 0; rl < redLights.length; rl++) {
				var hum =
					0.93 +
					Math.sin(t * 2.3 + rl * 1.7) * 0.05 +
					(hash(Math.floor(t * 9) + rl * 31) > 0.96 ? -0.25 : 0);
				redLights[rl].intensity = RED_POWER * hum;
				redGlows[rl].material.opacity = 0.8 * hum;
			}

			/* lantern flicker */
			var fk = 0.92 + hash(Math.floor(t * 11)) * 0.12 + Math.sin(t * 3.1) * 0.04;
			lamp.intensity = 1.5 * fk;
			lampKey.intensity = 3.4 * fk;
			lampHalo.material.opacity = 0.8 * fk;
			flame.material.uniforms.time.value = t;
			flame.quaternion.copy(camera.quaternion);
			flame.scale.set(1, 0.86 + (fk - 0.9) * 1.2, 1);
		}
	};
}
