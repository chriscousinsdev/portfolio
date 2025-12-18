<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Footer from '$lib/components/Footer.svelte';
	import '../app.css';
	let { children } = $props();

	const handleLinksClick = (event: MouseEvent) => {
		event.preventDefault();
		goto('/', { state: { links: true }})
	}

	const isWorkPage = $derived(page.url.pathname === "/work")
</script>

<nav 
	class={`flex flex-wrap justify-center items-center font-bold relative z-50 text-center px-4 text-sm sm:text-base md:text-lg lg:text-xl gap-x-12 sm:gap-x-16 lg:gap-x-32 gap-y-2 pt-8 pb-7
		${isWorkPage ? "sticky top-0" : ""}
	`}
>
	<a href="/">home</a>
	<a href="/work">work</a>
	<a href="/" onclick={handleLinksClick}>my links</a>
</nav>

{#if isWorkPage}
	<div class="fixed bottom-0 left-0 z-50 p-6 isolate">
		<Footer />
	</div>
{/if}

{@render children()}
