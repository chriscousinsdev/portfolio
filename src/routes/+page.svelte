<script lang="ts">
	import ProjectPage from '$lib/components/ProjectPage.svelte';
	import booster from '$lib/fonts/booster-polygonal.woff2?url';
	import { projects } from '$lib/projects';
</script>

<svelte:head>
	<title>chriscousinsdev</title>
	<meta
		name="description"
		content="Chris Cousins, software engineer. Projects: Rust Kickoff 2 server plugins and Sanlam payments."
	/>
	<link rel="preload" as="font" type="font/woff2" href={booster} crossorigin="anonymous" />
</svelte:head>

<ProjectPage project={projects[0]} />
