// @ts-nocheck
/* The studio room the scenes take their reflections from. This is three.js's
   RoomEnvironment as it stood when the scenes were lit (r147): later versions of it
   are written for the newer light units and would come out far brighter here.
   https://github.com/google/model-viewer/blob/master/packages/model-viewer/src/three-components/EnvironmentScene.ts */
import * as T from 'three';

function panel(intensity) {
	const material = new T.MeshBasicMaterial();
	material.color.setScalar(intensity);
	return material;
}

export class RoomEnvironment extends T.Scene {
	constructor() {
		super();
		const geometry = new T.BoxGeometry();
		geometry.deleteAttribute('uv');
		const roomMaterial = new T.MeshStandardMaterial({ side: T.BackSide });
		const boxMaterial = new T.MeshStandardMaterial();

		const mainLight = new T.PointLight(0xffffff, 5.0, 28, 2);
		mainLight.position.set(0.418, 16.199, 0.3);
		this.add(mainLight);

		const room = new T.Mesh(geometry, roomMaterial);
		room.position.set(-0.757, 13.219, 0.717);
		room.scale.set(31.713, 28.305, 28.591);
		this.add(room);

		/* position, turn about y, scale */
		const boxes = [
			[-10.906, 2.009, 1.846, -0.195, 2.328, 7.905, 4.651],
			[-5.607, -0.754, -0.758, 0.994, 1.97, 1.534, 3.955],
			[6.167, 0.857, 7.803, 0.561, 3.927, 6.285, 3.687],
			[-2.017, 0.018, 6.124, 0.333, 2.002, 4.566, 2.064],
			[2.291, -0.756, -2.621, -0.286, 1.546, 1.552, 1.496],
			[-2.193, -0.369, -5.547, 0.516, 3.875, 3.487, 2.986]
		];
		for (const b of boxes) {
			const box = new T.Mesh(geometry, boxMaterial);
			box.position.set(b[0], b[1], b[2]);
			box.rotation.set(0, b[3], 0);
			box.scale.set(b[4], b[5], b[6]);
			this.add(box);
		}

		/* glowing panels: brightness, position, scale */
		const panels = [
			[50, -16.116, 14.37, 8.208, 0.1, 2.428, 2.739],
			[50, -16.109, 18.021, -8.207, 0.1, 2.425, 2.751],
			[17, 14.904, 12.198, -1.832, 0.15, 4.265, 6.331],
			[43, -0.462, 8.89, 14.52, 4.38, 5.441, 0.088],
			[20, 3.235, 11.486, -12.541, 2.5, 2.0, 0.1],
			[100, 0.0, 20.0, 0.0, 1.0, 0.1, 1.0]
		];
		for (const p of panels) {
			const light = new T.Mesh(geometry, panel(p[0]));
			light.position.set(p[1], p[2], p[3]);
			light.scale.set(p[4], p[5], p[6]);
			this.add(light);
		}
	}
}
