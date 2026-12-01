// @ts-nocheck
/* three.js and each scene are separate chunks, fetched only when a scene is mounted */
const builders = {
	kickoff: () => import('./kickoff.js'),
	sanlam: () => import('./sanlam.js'),
	about: () => import('./about.js')
};

/* Resolves to [kit, build] for the named scene */
export function load(name) {
	return Promise.all([import('./kit.js'), builders[name]().then((scene) => scene.default)]);
}
