<script lang="ts">
	import { page } from "$app/state";

    const arrow_forward = '/assets/arrow_forward.png'

	let { onClickHandler, rotation, offset = 12, label }: { onClickHandler: () => void, rotation: number, offset?: number, label?: string } = $props();
	const isWorkPage = $derived(page.url.pathname === "/work")
</script>

<button 
    onclick={onClickHandler} 
    class={`fixed -translate-x-1/2 left-1/2 z-50 flex flex-col items-center justify-center ${isWorkPage ? "pb-6" : ""} xl:pb-0`} 
    style={`bottom: calc(env(safe-area-inset-bottom) + ${offset}px);`}
>
    <span>{label}</span>
    <img 
        alt="a down arrow"src={arrow_forward}
        style="transform: rotate({rotation}deg); transition: transform 0.5s ease;" 
        class="aspect-square w-8"
     />
</button>