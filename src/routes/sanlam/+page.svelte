<script lang="ts">
	import ProjectPage from '$lib/components/ProjectPage.svelte';
	import { projects } from '$lib/projects';
</script>

<svelte:head>
	<title>{projects[1].title} · chriscousinsdev</title>
	<meta name="description" content="{projects[1].title}, a project by Chris Cousins." />
</svelte:head>

<ProjectPage project={projects[1]} />
