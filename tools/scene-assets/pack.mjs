/* Packs the raw scene assets for the site.

   node pack.mjs <raw> [--font <file.otf>]

   <raw> holds models/*.glb (textures referenced by name in material.extras.ptex),
   and tex/*. Output goes to static/scenes as content-hashed files,
   with src/lib/scenes/manifest.json mapping the original names to them.

   Models: vertex data is quantised and meshopt-compressed.
   Textures: converted to WebP and sized for how large they appear on screen. */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import subsetFont from 'subset-font';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '../..');
const args = process.argv.slice(2);
const raw = path.resolve(args[0] || 'raw');
const fontAt = args.indexOf('--font');
const outDir = path.join(site, 'static/scenes');
/* packed here first, and only swapped in once everything has packed: a wrong <raw> or a
   missing texture must not take the existing files with it */
const workDir = outDir + '.tmp';
const libDir = path.join(site, 'src/lib/scenes');

/* Textures the scenes ask for by name, besides those the models reference */
const EXTRA_TEXTURES = [
	'rr_rock_flat_bc_1024.webp',
	'rr_rock_flat_nrm_512.webp',
	'rr_sand_bc_1024.webp',
	'rr_sand_nrm_512.webp',
	'rr_gravel_bc_1024.webp',
	'rr_gravel_nrm_512.webp',
	'wood_floor_diffuse.jpg',
	'wood_floor_nor_gl.jpg',
	'wood_floor_rough.jpg',
	'plastered_wall_04_nor_gl.jpg'
];

/* Models whose mesh nodes are repositioned by scene code: quantising would
   put a transform on those nodes, so their vertices stay as floats. */
const KEEP_FLOAT = new Set(['ak47']);

/* Largest edge, in pixels, by texture name. First match wins; no match keeps the size. */
const SIZES = [
	[/^rr_Kick[Hh]azmat_.*_bc_/, 1024],
	[/^rr_Kick[Hh]azmat_.*_orm_/, 512],
	[
		/^rr_(FuelGenerator|light_fixtures|stalagmites|lantern|KickGems|loot_barrel|ak47_combined|rocketlauncher)_bc_/,
		512
	],
	[/^rr_truck_.*_nrm_/, 512],
	[/^metal_office_desk_/, 1024],
	[/^(wall_clock|hanging_picture_frame_02)_(?!artwork_diff)/, 512],
	[/_(nor_gl|arm|rough|roughness)_1k\.jpg$/, 512]
];

const KEEP_EXACT = /^rr_(rock_14|rock_flat|sand|gravel)_/;

function hashed(name, ext, data) {
	const hash = createHash('sha256').update(data).digest('hex').slice(0, 8);
	return `${name}.${hash}.${ext}`;
}

function kb(n) {
	return (n / 1024).toFixed(0).padStart(6) + ' KB';
}

async function packModel(io, file) {
	const name = path.basename(file, '.glb');
	const doc = await io.read(file);
	const textures = new Set();
	for (const material of doc.getRoot().listMaterials()) {
		const ptex = material.getExtras().ptex;
		if (!ptex) continue;
		for (const key of ['map', 'normalMap', 'orm', 'emissiveMap']) {
			if (ptex[key]) textures.add(ptex[key]);
		}
	}
	const steps = [
		dedup({ propertyTypes: [PropertyType.ACCESSOR] }),
		prune({ keepExtras: true, keepLeaves: true, keepAttributes: true }),
		reorder({ encoder: MeshoptEncoder })
	];
	if (!KEEP_FLOAT.has(name)) {
		steps.push(
			quantize({
				/* colour sets stay as they are: the cave's second set holds its texture blend weights */
				pattern: /^(POSITION|NORMAL|TANGENT|TEXCOORD|JOINTS|WEIGHTS)(_\d+)?$/,
				quantizePosition: 14,
				quantizeNormal: 12,
				quantizeTexcoord: 14,
				quantizeWeight: 8,
				quantizeGeneric: 16
			})
		);
	}
	await doc.transform(...steps);
	doc
		.createExtension(EXTMeshoptCompression)
		.setRequired(true)
		.setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
	const data = await io.writeBinary(doc);
	const out = hashed(name, 'glb', data);
	fs.writeFileSync(path.join(workDir, out), data);
	return { name, out, before: fs.statSync(file).size, after: data.length, textures };
}

async function packTexture(name) {
	const file = path.join(raw, 'tex', name);
	const input = fs.readFileSync(file);
	const meta = await sharp(input).metadata();
	const rule = SIZES.find(([re]) => re.test(name));
	const limit = rule ? rule[1] : Infinity;
	const edge = Math.max(meta.width, meta.height);
	const isData = /_(nrm|nor_gl|orm|arm|rough|roughness)[_.]/.test(name);
	let img = sharp(input);
	if (edge > limit)
		img = img.resize({ width: limit, height: limit, fit: 'inside', kernel: 'lanczos3' });
	let data = await img
		.webp({ quality: isData ? 86 : 80, effort: 6, smartSubsample: true })
		.toBuffer();
	/* an input that is already a right-sized WebP is only re-encoded when that saves a fifth or more */
	if (meta.format === 'webp' && edge <= limit && data.length > input.length * 0.8) data = input;
	/* the cave's tiling ground layers are all fine grain, which re-encoding smears away */
	if (KEEP_EXACT.test(name)) data = input;
	const out = hashed(name.replace(/\.\w+$/, ''), 'webp', data);
	fs.writeFileSync(path.join(workDir, out), data);
	return { name, out, before: input.length, after: data.length };
}

async function main() {
	await MeshoptEncoder.ready;
	await MeshoptDecoder.ready;
	fs.rmSync(workDir, { recursive: true, force: true });
	fs.mkdirSync(workDir, { recursive: true });
	fs.mkdirSync(libDir, { recursive: true });

	const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
		'meshopt.encoder': MeshoptEncoder,
		'meshopt.decoder': MeshoptDecoder
	});

	const manifest = { models: {}, textures: {} };
	const wanted = new Set(EXTRA_TEXTURES);
	let before = 0;
	let after = 0;

	const models = fs.readdirSync(path.join(raw, 'models')).filter((f) => f.endsWith('.glb'));
	for (const f of models.sort()) {
		const r = await packModel(io, path.join(raw, 'models', f));
		manifest.models[r.name] = r.out;
		r.textures.forEach((t) => wanted.add(t));
		before += r.before;
		after += r.after;
		console.log(kb(r.before), '->', kb(r.after), ' ', r.name);
	}
	console.log(kb(before), '->', kb(after), '  all models\n');

	let tBefore = 0;
	let tAfter = 0;
	for (const name of [...wanted].sort()) {
		const r = await packTexture(name);
		manifest.textures[r.name] = r.out;
		tBefore += r.before;
		tAfter += r.after;
		console.log(kb(r.before), '->', kb(r.after), ' ', r.name);
	}
	console.log(kb(tBefore), '->', kb(tAfter), '  all textures');

	fs.rmSync(outDir, { recursive: true, force: true });
	fs.renameSync(workDir, outDir);
	fs.writeFileSync(path.join(libDir, 'manifest.json'), JSON.stringify(manifest, null, '\t') + '\n');

	if (fontAt >= 0) {
		const font = fs.readFileSync(path.resolve(args[fontAt + 1]));
		const text = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:;!?&-\'"()/+';
		const woff2 = await subsetFont(font, text, { targetFormat: 'woff2' });
		const fonts = path.join(site, 'src/lib/fonts');
		fs.mkdirSync(fonts, { recursive: true });
		fs.writeFileSync(path.join(fonts, 'booster-polygonal.woff2'), woff2);
		console.log('\nfont', kb(font.length), '->', kb(woff2.length));
	}
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
