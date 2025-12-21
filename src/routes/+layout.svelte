<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Footer from '$lib/components/Footer.svelte';
	import '../app.css';
	let { children } = $props();
	import { onNavigate } from "$app/navigation"

	const handleLinksClick = (event: MouseEvent) => {
		event.preventDefault();
		goto('/', { state: { links: true }})
	}

	const isWorkPage = $derived(page.url.pathname === "/work/")

	onNavigate((navigation) => {
		if (!document.startViewTransition) return
		return new Promise<void>((resolve) => {
			document.startViewTransition(async () => {
				resolve()
				await navigation.complete
			})
		})
	})
</script>

<nav 
	class={`flex flex-wrap justify-center items-center font-bold relative z-50 text-center px-4 text-sm sm:text-base md:text-lg lg:text-xl gap-x-16 sm:gap-x-20 lg:gap-x-32 gap-y-2 pt-5 pb-4 lg:pt-8 lg:pb-7
		${isWorkPage ? "sticky top-0" : ""}
	`}
>
	<a href="/">home</a>
	<a href="/work">work</a>
	<a href="/" onclick={handleLinksClick}>links</a>
</nav>

{#if isWorkPage}
	<div class="fixed bottom-0 left-0 z-50 p-6 isolate">
		<Footer />
	</div>
{/if}

{@render children()}
