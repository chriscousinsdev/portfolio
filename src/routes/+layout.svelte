<script lang="ts">
	import { goto } from '$app/navigation';
	import '../app.css';
	let { children } = $props();

	const handleLinksClick = (event: MouseEvent) => {
		event.preventDefault();
		goto('/', { state: { links: true }})
	}
</script>

<nav class="flex flex-wrap justify-center items-center font-bold mt-8 mb-7 z-30 bg-offblack text-center px-4 text-sm sm:text-base md:text-lg lg:text-xl gap-x-12 sm:gap-x-16 lg:gap-x-32 gap-y-2">
	<a href="/">home</a>
	<a href="/work">my work</a>
	<a href="/" onclick={handleLinksClick}>my links</a>
</nav>

{@render children()}
