// @ts-nocheck
/* Shared runtime for the 3D scenes: mounting a scene on a canvas, and loading
   the packed models and textures from /scenes. */
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import manifest from './manifest.json';

/* The scenes were lit and coloured the older way: colours given as they are used, and
   lights in the old units. Both are kept, so the scenes look as they were made to. */
T.ColorManagement.enabled = false;

export const K = {};

/* What the scene being built or run has loaded. One scene is mounted at a time. */
let cur = null;

function url(file) {
	return (K.base || '') + '/scenes/' + file;
}

/* Mount a scene on a canvas. build(scene, camera, renderer) returns
   { update(t, dt), frame(aspect), shadowEvery }. Returns { dispose } or null.
   The canvas may be an OffscreenCanvas in a worker, so nothing here touches the page:
   opts.view = { w, h, dpr, active } is kept up to date by whoever owns the canvas.
   Performance: rendering pauses while the view is not active; resolution starts at 1.5x to 2x
   and steps down if frames run slow; shadows re-render every `shadowEvery` frames (0 = only
   when the scene changes).
   The scene's clock starts when everything has loaded, which is when onReady is called. */
export function mount(canvas, build, opts) {
	opts = opts || {};
	if (!canvas) return null;
	var renderer;
	try {
		renderer = new T.WebGLRenderer({
			canvas: canvas,
			antialias: true,
			powerPreference: 'high-performance'
		});
	} catch {
		return null;
	}
	var ctx = { alive: true, pending: 0, changes: 0, textures: {}, blobs: {}, models: {} };
	cur = ctx;
	var view = opts.view || { w: 0, h: 0, dpr: 1, active: true };
	var dpr = view.dpr || 1;
	/* sharp without waste: ordinary displays are drawn at 1.5x, dense ones at their own density up to 2x */
	var maxRatio = Math.min(Math.max(dpr, 1.5), 2);
	var minRatio = Math.min(dpr, 1.25);
	var ratio = maxRatio;
	renderer.setPixelRatio(ratio);
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.PCFSoftShadowMap;
	renderer.outputColorSpace = T.SRGBColorSpace;
	renderer._useLegacyLights = true;
	/* no waiting on each shader to report errors as it is made */
	renderer.debug.checkShaderErrors = false;

	var scene = new T.Scene();
	var camera = new T.PerspectiveCamera(34, 1, 0.1, 200);
	K.shadowDirty = false;
	K.fixedT = opts.fixedTime == null ? null : opts.fixedTime;
	var api = build(scene, camera, renderer) || {};
	var manualShadows = api.shadowEvery != null;
	if (manualShadows) renderer.shadowMap.autoUpdate = false;
	var idle = false;
	var raf = 0;
	var lastW = 0;
	var lastH = 0;
	var frame = 0;
	var acc = 0;
	var cnt = 0;
	var clock = new T.Clock();
	var lastDraw = 0;
	var settled = 0;
	var compiling = false;
	var compiled = -1;
	var redoShadows = false;
	var started = -1;

	function size() {
		var w = Math.round(view.w);
		var h = Math.round(view.h);
		if (!w || !h) return false;
		if (w !== lastW || h !== lastH) {
			lastW = w;
			lastH = h;
			renderer.setPixelRatio(ratio);
			renderer.setSize(w, h, false);
			camera.aspect = w / h;
			if (api.frame) api.frame(w / h);
			camera.updateProjectionMatrix();
		}
		return true;
	}

	function loop() {
		if (!ctx.alive) return;
		raf = requestAnimationFrame(loop);
		if (!view.active) {
			idle = true;
			return;
		}
		if (idle) {
			/* the time spent paused is left out, so the scene carries on from where it stopped and
			   the pause is not read as a slow frame */
			idle = false;
			var away = clock.getDelta();
			if (started >= 0) started += away;
		}
		if (!size()) return;
		/* high refresh displays: draw at most ~72 times a second */
		var now = performance.now();
		if (K.fixedT == null && now - lastDraw < 13) return;
		lastDraw = now;
		var raw = clock.getDelta();
		var dt = Math.min(raw, 0.05);
		var run = started < 0 ? 0 : clock.elapsedTime - started;
		var t = K.fixedT != null ? K.fixedT : run;
		if (api.update) api.update(t, started < 0 ? 0 : dt);
		frame++;
		if (manualShadows) {
			if (K.shadowDirty || run < 4 || (api.shadowEvery > 0 && frame % api.shadowEvery === 0)) {
				renderer.shadowMap.needsUpdate = true;
				K.shadowDirty = false;
			}
		}
		if (started < 0) {
			/* Still loading, and not on show yet, so nothing is drawn. Drawing would stop and
			   wait for each new shader in turn; instead the shaders for whatever has arrived
			   are handed over to be compiled in the background, alongside the downloads. */
			if (K.shadowDirty) {
				ctx.changes++;
				K.shadowDirty = false;
				redoShadows = true;
			}
			if (!compiling && compiled !== ctx.changes) {
				var upTo = ctx.changes;
				compiling = true;
				scene.updateMatrixWorld();
				var done = function () {
					compiling = false;
					compiled = upTo;
				};
				renderer.compileAsync(scene, camera).then(done, done);
			}
			if (ctx.pending || compiling || compiled !== ctx.changes) {
				settled = 0;
				return;
			}
			if (redoShadows) {
				redoShadows = false;
				renderer.shadowMap.needsUpdate = true;
			}
		}
		renderer.render(scene, camera);

		if (started < 0) {
			/* loaded once nothing has been outstanding for a few frames in a row */
			settled = ctx.pending ? 0 : settled + 1;
			if (settled >= 3) {
				started = clock.elapsedTime;
				if (opts.onReady) opts.onReady();
			}
			return;
		}

		/* step resolution down if the last 45 frames averaged under ~42 fps */
		if (K.fixedT == null && run > 5 && raw < 0.4) {
			acc += raw;
			cnt++;
			if (cnt >= 45) {
				if (acc / cnt > 0.024 && ratio > minRatio) {
					ratio = Math.max(minRatio, ratio - 0.25);
					lastW = 0;
				}
				acc = 0;
				cnt = 0;
			}
		}
	}
	loop();

	return {
		dispose: function () {
			ctx.alive = false;
			if (cur === ctx) cur = null;
			cancelAnimationFrame(raf);
			scene.traverse(function (m) {
				if (m.geometry) m.geometry.dispose();
				var mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
				for (var i = 0; i < mats.length; i++) mats[i].dispose();
			});
			for (var key in ctx.textures) {
				var tx = ctx.textures[key];
				tx.dispose();
				if (tx.image && tx.image.close) tx.image.close();
			}
			if (scene.environment) scene.environment.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
		}
	};
}

/* A 2D canvas to draw a texture on, on the page or in a worker */
K.canvas = function () {
	return typeof OffscreenCanvas !== 'undefined'
		? new OffscreenCanvas(1, 1)
		: document.createElement('canvas');
};

/* The fonts available to those canvases */
K.fonts = function () {
	return typeof document !== 'undefined' ? document.fonts : self.fonts;
};

/* Keep the scene counted as loading while fn waits on something outside the loaders */
K.wait = function (fn, ms) {
	var ctx = cur;
	if (!ctx) return;
	ctx.pending++;
	setTimeout(function () {
		ctx.pending--;
		if (!ctx.alive) return;
		cur = ctx;
		fn();
	}, ms);
};

/* Place the camera, then pan it so the subject sits right of centre
   (shiftRight > 0) and/or above centre (shiftUp > 0), in world units. */
K.aim = function (camera, pos, target, shiftRight, shiftUp) {
	var p = new T.Vector3(pos[0], pos[1], pos[2]);
	var g = new T.Vector3(target[0], target[1], target[2]);
	var fwd = g.clone().sub(p).normalize();
	var right = new T.Vector3().crossVectors(fwd, new T.Vector3(0, 1, 0)).normalize();
	var up = new T.Vector3().crossVectors(right, fwd).normalize();
	var off = right.multiplyScalar(-(shiftRight || 0)).add(up.multiplyScalar(-(shiftUp || 0)));
	p.add(off);
	g.add(off);
	camera.position.copy(p);
	camera.lookAt(g);
};

/* Model materials name their textures in material.extras.ptex; the manifest
   maps those names, and the model names, to the packed files. */
K.hasTex = function (name) {
	return !!manifest.textures[name];
};

/* Texture by name. o: { srgb, repeat: [x, y], flip, onload } */
K.tex = function (name, o) {
	o = o || {};
	var ctx = cur;
	var key =
		name + (o.srgb ? '|s' : '') + (o.flip ? '|f' : '') + (o.repeat ? '|' + o.repeat.join('x') : '');
	if (ctx.textures[key]) return ctx.textures[key];
	var t = new T.Texture();
	t.flipY = false;
	if (o.srgb) t.colorSpace = T.SRGBColorSpace;
	t.wrapS = t.wrapT = T.RepeatWrapping;
	if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
	t.anisotropy = 16;
	ctx.textures[key] = t;
	var file = manifest.textures[name];
	if (file && self.createImageBitmap) {
		var blob =
			ctx.blobs[name] ||
			(ctx.blobs[name] = fetch(url(file)).then(function (r) {
				if (!r.ok) throw new Error('texture ' + name + ' ' + r.status);
				return r.blob();
			}));
		var bitmapOpts = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
		if (o.flip) bitmapOpts.imageOrientation = 'flipY';
		ctx.pending++;
		blob
			.then(function (b) {
				return createImageBitmap(b, bitmapOpts);
			})
			.then(function (bmp) {
				if (!ctx.alive) {
					bmp.close();
					return;
				}
				t.image = bmp;
				t.needsUpdate = true;
				if (o.onload) o.onload(t);
			})
			.catch(function (e) {
				console.error(e);
			})
			.then(function () {
				ctx.pending--;
			});
	}
	return t;
};

function parse(ctx, name) {
	var file = manifest.models[name];
	if (!file) return Promise.reject(new Error('no model ' + name));
	return fetch(url(file))
		.then(function (r) {
			if (!r.ok) throw new Error('model ' + name + ' ' + r.status);
			return r.arrayBuffer();
		})
		.then(function (buffer) {
			return new Promise(function (resolve, reject) {
				new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buffer, '', resolve, reject);
			});
		})
		.then(function (g) {
			var skinned = false;
			cur = ctx.alive ? ctx : cur;
			g.scene.traverse(function (m) {
				if (!m.isMesh) return;
				if (m.isSkinnedMesh) skinned = true;
				if (!ctx.alive) return;
				var mats = Array.isArray(m.material) ? m.material : [m.material];
				for (var i = 0; i < mats.length; i++) {
					var mat = mats[i];
					var p = mat && mat.userData && mat.userData.ptex;
					if (!p || mat.userData.ptexDone) continue;
					mat.userData.ptexDone = true;
					var rp = p.repeat || null;
					if (p.map) mat.map = K.tex(p.map, { srgb: true, repeat: rp });
					if (p.normalMap) mat.normalMap = K.tex(p.normalMap, { repeat: rp });
					if (p.orm) {
						mat.roughnessMap = K.tex(p.orm, { repeat: rp });
						mat.metalnessMap = mat.roughnessMap;
					}
					if (p.emissiveMap) mat.emissiveMap = K.tex(p.emissiveMap, { srgb: true });
					mat.needsUpdate = true;
				}
			});
			return { scene: g.scene, skinned: skinned };
		});
}

/* Each model is fetched and parsed once per scene. Every use after that is a copy
   sharing its geometry and materials; a skinned model is handed over as it is. */
K.loadModel = function (name, cb) {
	var ctx = cur;
	if (!ctx) return;
	var entry = ctx.models[name] || (ctx.models[name] = parse(ctx, name));
	ctx.pending++;
	entry
		.then(function (model) {
			if (!ctx.alive) return;
			cur = ctx;
			cb({ scene: model.skinned ? model.scene : model.scene.clone(true) });
		})
		.catch(function (e) {
			console.error('model failed', name, e);
			if (ctx.alive) cb(null);
		})
		.then(function () {
			ctx.pending--;
		});
};

/* Load a model and add it to parent with shadows on.
   o: { pos, rotY, scale, env, cast, matte, cutout, done } */
K.place = function (parent, name, o) {
	o = o || {};
	K.loadModel(name, function (g) {
		if (!g) return;
		var root = g.scene;
		root.traverse(function (m) {
			if (!m.isMesh) return;
			m.castShadow = o.cast !== false;
			m.receiveShadow = true;
			m.frustumCulled = !m.isSkinnedMesh;
			var mats = Array.isArray(m.material) ? m.material : [m.material];
			for (var i = 0; i < mats.length; i++) {
				var mat = mats[i];
				if (!mat) continue;
				if (o.env != null) mat.envMapIntensity = o.env;
				if (o.matte) {
					mat.metalness = 0;
					mat.roughness = o.matte === true ? 0.85 : o.matte;
				}
				if (o.cutout) {
					mat.transparent = false;
					mat.alphaTest = 0.45;
					mat.depthWrite = true;
					mat.side = T.DoubleSide;
				}
			}
		});
		if (o.pos) root.position.set(o.pos[0], o.pos[1], o.pos[2]);
		if (o.rotY) root.rotation.y = o.rotY;
		if (o.scale) root.scale.setScalar(o.scale);
		parent.add(root);
		if (o.done) o.done(root, g);
		K.shadowDirty = true;
		if (cur) cur.changes++;
	});
};

/* Rotate a bone by a world-space quaternion. */
K.rotWorld = function (bone, q) {
	var pq = bone.parent.getWorldQuaternion(new T.Quaternion());
	var wq = bone.getWorldQuaternion(new T.Quaternion()).premultiply(q);
	bone.quaternion.copy(pq.invert().multiply(wq));
	bone.updateWorldMatrix(false, true);
};

/* Two-bone IK: put the hand bone on a world-space target, keeping the elbow's bend plane. */
function cl(v) {
	return Math.max(-1, Math.min(1, v));
}
K.reach = function (up, low, hand, target) {
	if (!up || !low || !hand) return;
	up.updateWorldMatrix(true, true);
	var a = up.getWorldPosition(new T.Vector3());
	var b = low.getWorldPosition(new T.Vector3());
	var c = hand.getWorldPosition(new T.Vector3());
	var lab = a.distanceTo(b);
	var lcb = b.distanceTo(c);
	var lat = Math.min(Math.max(a.distanceTo(target), 0.01), lab + lcb - 0.004);
	var ac = c.clone().sub(a).normalize();
	var ab = b.clone().sub(a).normalize();
	var ba = a.clone().sub(b).normalize();
	var bc = c.clone().sub(b).normalize();
	var A0 = Math.acos(cl(ac.dot(ab)));
	var B0 = Math.acos(cl(ba.dot(bc)));
	var A1 = Math.acos(cl((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat)));
	var B1 = Math.acos(cl((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb)));
	var axis = new T.Vector3().crossVectors(ac, ab);
	if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0);
	axis.normalize();
	K.rotWorld(up, new T.Quaternion().setFromAxisAngle(axis, A1 - A0));
	K.rotWorld(low, new T.Quaternion().setFromAxisAngle(axis, B1 - B0));
	c = hand.getWorldPosition(new T.Vector3());
	K.rotWorld(
		up,
		new T.Quaternion().setFromUnitVectors(c.sub(a).normalize(), target.clone().sub(a).normalize())
	);
};
