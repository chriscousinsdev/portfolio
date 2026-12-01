<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto, preloadData } from '$app/navigation';
	import Poster from '$lib/components/Poster.svelte';
	import SceneCanvas from '$lib/components/SceneCanvas.svelte';
	import { projects, type Project } from '$lib/projects';

	let { project }: { project: Project } = $props();

	const index = $derived(projects.indexOf(project));
	const previous = $derived(projects[index - 1]);
	const next = $derived(projects[index + 1]);

	/* how long the slide between projects takes; the same as the track's transition below */
	const SLIDE_MS = 350;

	let open = $state(false);

	/* Dragging the scene sideways moves to the next or previous project. The neighbours sit
	   either side as stills, so the pull slides one project off and the other on; let go far
	   enough and the slide finishes, then the real page takes over from its still. */
	let page: HTMLDivElement;
	let pull = $state(0);
	let pulling = $state(false);
	let from: { x: number; y: number; id: number } | null = null;
	let dragged = false;
	let leaving = $state<'next' | 'previous' | null>(null);
	/* set as soon as a slide is asked for, a frame before `leaving` moves the page */
	let sliding = false;
	let leave: ReturnType<typeof setTimeout> | undefined;

	/* change pages once the slide has run to its end; at once where motion is turned off */
	function go(href: string) {
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		leave = setTimeout(() => goto(href), still ? 0 : SLIDE_MS);
	}
	/* the neighbours' stills are fetched once the page is idle, well before any drag */
	let neighbours = $state(false);

	function grab(event: PointerEvent) {
		dragged = false;
		if (open || leaving || sliding || event.button !== 0) return;
		if ((event.target as Element).closest('button, nav')) return;
		from = { x: event.clientX, y: event.clientY, id: event.pointerId };
	}

	function drag(event: PointerEvent) {
		if (!from || event.pointerId !== from.id) return;
		const dx = event.clientX - from.x;
		const dy = event.clientY - from.y;
		if (!pulling) {
			/* only a mostly sideways movement counts, so the page can still scroll */
			if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
			pulling = true;
			dragged = true;
			neighbours = true;
			try {
				page.setPointerCapture(event.pointerId);
			} catch {
				/* the pointer has already gone */
			}
			getSelection()?.removeAllRanges();
			const toward = dx < 0 ? next : previous;
			if (toward) preloadData(toward.href);
		}
		/* with nowhere to go in that direction the page resists */
		pull = (dx < 0 ? next : previous) ? dx : dx * 0.2;
	}

	function release(event: PointerEvent) {
		if (!from || event.pointerId !== from.id) return;
		const target = pull < 0 ? next : previous;
		const far = Math.abs(pull) > Math.min(140, page.clientWidth * 0.18);
		from = null;
		pulling = false;
		/* the click that ends a drag comes straight after this; one from the keyboard later is real */
		setTimeout(() => (dragged = false));
		if (target && far && !sliding && event.type === 'pointerup') {
			leaving = pull < 0 ? 'next' : 'previous';
			go(target.href);
		} else pull = 0;
	}

	/* The arrows, the dots and the arrow keys move between projects with the same slide as a
	   drag, so it is one movement however it is started. */
	async function slide(way: 'next' | 'previous') {
		const target = way === 'next' ? next : previous;
		if (!target || leaving || sliding || open || from) return;
		sliding = true;
		preloadData(target.href);
		/* the neighbour's still has to be on the page, and painted, before it can slide in */
		neighbours = true;
		await tick();
		requestAnimationFrame(() => {
			leaving = way;
			go(target.href);
		});
	}

	/* a plain click on a link to a neighbouring project slides to it; anything else, such as
	   opening it in a new tab, is left to the browser */
	function follow(event: MouseEvent, item: Project) {
		const way = item === next ? 'next' : item === previous ? 'previous' : null;
		if (!way || event.button !== 0) return;
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		slide(way);
	}

	function keys(event: KeyboardEvent) {
		if (event.key === 'Escape') hide();
		else if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		else if (event.key === 'ArrowRight') slide('next');
		else if (event.key === 'ArrowLeft') slide('previous');
	}

	/* letting go of a drag over a link is not a click on it */
	function swallow(event: MouseEvent) {
		if (!dragged) return;
		dragged = false;
		event.preventDefault();
		event.stopPropagation();
	}
	let hint = $state<HTMLButtonElement>();
	let shut = $state<HTMLButtonElement>();

	onMount(() => {
		const idle = () => (neighbours = true);
		if ('requestIdleCallback' in window) requestIdleCallback(idle, { timeout: 4000 });
		else setTimeout(idle, 1500);
		/* leaving the page some other way calls off a slide that was on its way */
		return () => clearTimeout(leave);
	});

	async function show() {
		open = true;
		await tick();
		shut?.focus({ preventScroll: true });
	}

	async function hide() {
		if (!open) return;
		open = false;
		/* the hint cannot take focus until the page has caught up and it is no longer inert */
		await tick();
		hint?.focus({ preventScroll: true });
	}

	/* with the details open, a click anywhere but on the words of their date, title or text
	   closes them: the empty space beside a line of words closes them too */
	function dismiss(node: HTMLElement) {
		const click = (event: MouseEvent) => {
			/* kept from the page behind, which would take it as a click to open them again */
			event.stopPropagation();
			if (!(event.target as Element).closest('.ink')) hide();
		};
		node.addEventListener('click', click);
		return { destroy: () => node.removeEventListener('click', click) };
	}

	/* a click anywhere on the scene opens the details; links and buttons keep their own job */
	function reveal(event: MouseEvent) {
		if (open || (event.target as Element).closest('a, button')) return;
		show();
	}
</script>

<svelte:window onkeydown={keys} />

{#snippet words(item: Project, heading: boolean)}
	<article>
		<div class="when">{item.when}</div>
		{#if heading}
			<h1>{item.title}</h1>
		{:else}
			<div class="title">{item.title}</div>
		{/if}
	</article>
{/snippet}

{#snippet still(item: Project, side: 'before' | 'after')}
	<div class="still {side} t-{item.scene}" aria-hidden="true" inert>
		<Poster scene={item.scene} />
		<div class="shade"></div>
		<div class="stage">{@render words(item, false)}</div>
	</div>
{/snippet}

<div
	class="track"
	class:pulling
	style:transform={leaving
		? `translateX(${leaving === 'next' ? '-100%' : '100%'})`
		: pull
			? `translateX(${pull}px)`
			: undefined}
>
	{#if neighbours && previous}{@render still(previous, 'before')}{/if}
	{#if neighbours && next}{@render still(next, 'after')}{/if}

	<!-- the click-anywhere handler is a shortcut: the hint button below does the same from the keyboard -->
	<div
		role="presentation"
		class="page t-{project.scene}"
		class:pulling
		bind:this={page}
		onpointerdown={grab}
		onpointermove={drag}
		onpointerup={release}
		onpointercancel={release}
		onclickcapture={swallow}
		onclick={reveal}
	>
		<SceneCanvas scene={project.scene} paused={open} warm={(next ?? previous)?.scene} />
		<div class="shade" aria-hidden="true"></div>

		<nav class="main" aria-label="Main" inert={open}>
			<a href="/about/">about</a>
		</nav>

		<main class="stage" inert={open}>
			{@render words(project, true)}
		</main>

		{#if previous}
			<a
				class="edge left"
				draggable="false"
				inert={open}
				href={previous.href}
				aria-label="Previous project: {previous.title}"
				onclick={(event) => follow(event, previous)}
			>
				<svg
					aria-hidden="true"
					width="72"
					height="72"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.8"
					stroke-linecap="round"
					stroke-linejoin="round"><path d="M15 5l-7 7 7 7"></path></svg
				>
			</a>
		{/if}
		{#if next}
			<a
				class="edge right"
				draggable="false"
				inert={open}
				href={next.href}
				aria-label="Next project: {next.title}"
				onclick={(event) => follow(event, next)}
			>
				<svg
					aria-hidden="true"
					width="72"
					height="72"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.8"
					stroke-linecap="round"
					stroke-linejoin="round"><path d="M9 5l7 7-7 7"></path></svg
				>
			</a>
		{/if}

		<nav class="dots" aria-label="Projects" inert={open}>
			{#each projects as item (item.href)}
				<a
					href={item.href}
					aria-label={item.title}
					aria-current={item === project ? 'page' : undefined}
					onclick={(event) => follow(event, item)}
				>
					<span></span>
				</a>
			{/each}
		</nav>

		<button
			type="button"
			class="hint"
			bind:this={hint}
			aria-haspopup="dialog"
			inert={open}
			onclick={show}
		>
			<span class="pulse" aria-hidden="true"></span>
			<span class="mouse">click me</span><span class="touch">tap me</span>
			<span class="sr">: show project details</span>
		</button>

		<div
			class="sheet"
			class:open
			role="dialog"
			aria-modal="true"
			aria-label="{project.title} details"
			inert={!open}
			use:dismiss
		>
			<button type="button" class="backdrop" aria-label="Close details" tabindex="-1" onclick={hide}
			></button>
			<div class="card" class:split={project.flow}>
				<div class="cols">
					<div class="words">
						<div class="when"><span class="ink">{project.when}</span></div>
						<h2><span class="ink">{project.title}</span></h2>
						<p>
							<span class="ink"
								>{#each project.details.split('**') as part, i (i)}{#if i % 2}<strong>{part}</strong
										>{:else}{part}{/if}{/each}</span
							>
						</p>
					</div>
					{#if project.flow}
						{@const flow = project.flow}
						<figure class="flow">
							<figcaption>{flow.title}</figcaption>
							<div class="chain">
								<ol>
									{#each flow.steps as step, i (step.name)}
										<li class:human={step.human} style:grid-row={i + 1}>
											<span>{i + 1}</span>
											<div><strong>{step.name}</strong><small>{step.note}</small></div>
										</li>
									{/each}
								</ol>
								{#if flow.loop}
									<div class="loop" style:grid-row="{flow.loop.to + 1} / {flow.loop.from + 2}">
										<b>{flow.loop.label}</b>
									</div>
								{/if}
							</div>
						</figure>
					{/if}
				</div>
				<button
					type="button"
					class="shut"
					bind:this={shut}
					aria-label="Close details"
					onclick={hide}
				>
					<svg
						aria-hidden="true"
						width="34"
						height="34"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"><path d="M5 15l7-7 7 7"></path></svg
					>
				</button>
			</div>
		</div>
	</div>
</div>

<style>
	.track {
		position: relative;
		transition: transform 0.35s cubic-bezier(0.3, 0.75, 0.2, 1);
	}
	.track.pulling {
		transition: none;
	}
	.still {
		position: absolute;
		top: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	.still.before {
		right: 100%;
	}
	.still.after {
		left: 100%;
	}

	.page {
		position: relative;
		height: 100vh;
		height: 100dvh;
		min-height: 620px;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		cursor: pointer;
		touch-action: pan-y;
	}
	.page.pulling {
		cursor: grabbing;
		user-select: none;
		-webkit-user-select: none;
	}
	/* each project's own type */
	.t-kickoff {
		--accent: #53fc18;
		--display: 'Booster Polygonal', Inter, 'Inter Fallback', sans-serif;
		--text: Inter, 'Inter Fallback', system-ui, sans-serif;
		--h1: clamp(44px, 6vw, 88px);
		--leading: 0.95;
		--tracking: 0.01em;
		--case: uppercase;
		--when: 19px;
		--body-weight: 400;
		--bold-weight: 800;
		--body-leading: 1.65;
	}
	.t-sanlam {
		--accent: #5cb0ff;
		--display: 'Segoe UI', 'Segoe UI Variable', system-ui, sans-serif;
		--text: 'Segoe UI', 'Segoe UI Variable', system-ui, sans-serif;
		--h1: clamp(40px, 5.2vw, 76px);
		--leading: 1;
		--tracking: -0.02em;
		--case: none;
		--when: 20px;
		--body-weight: 600;
		--bold-weight: 700;
		--body-leading: 1.6;
	}

	.shade {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			linear-gradient(
				270deg,
				rgba(13, 13, 13, 0.62) 0%,
				rgba(13, 13, 13, 0.34) 28%,
				rgba(13, 13, 13, 0) 52%
			),
			linear-gradient(0deg, rgba(13, 13, 13, 0.45) 0%, rgba(13, 13, 13, 0) 18%);
	}

	nav.main {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		padding: 20px 20px 0;
	}
	nav.main a {
		font-weight: 700;
		font-size: 18px;
		padding: 12px 16px;
	}

	.stage {
		position: absolute;
		inset: 0;
		pointer-events: none;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		padding: 0 clamp(24px, 3vw, 48px) 0 20px;
		text-shadow: 0 1px 14px rgba(0, 0, 0, 0.6);
	}
	article {
		position: relative;
		pointer-events: auto;
		max-width: 480px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.when {
		font-family: var(--display);
		font-size: var(--when);
		font-weight: 700;
		text-transform: var(--case);
		letter-spacing: var(--tracking);
		color: var(--accent);
	}
	article .when {
		position: absolute;
		bottom: 100%;
		left: 0;
		margin-bottom: 14px;
		white-space: nowrap;
	}
	h1,
	h2,
	.title {
		margin: 0;
		font-family: var(--display);
		font-weight: 700;
		text-transform: var(--case);
		line-height: var(--leading);
		letter-spacing: var(--tracking);
	}
	h1,
	.title {
		font-size: var(--h1);
	}
	h2 {
		font-size: clamp(32px, 3.6vw, 52px);
	}

	.shut {
		align-self: center;
		width: 56px;
		height: 56px;
		border-radius: 50%;
		border: 0;
		background: none;
		color: inherit;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		padding: 0;
		outline: none;
		-webkit-tap-highlight-color: transparent;
	}
	.shut svg {
		transition: transform 0.2s ease;
	}
	.shut:hover svg,
	.shut:focus-visible svg {
		transform: translateY(-3px);
	}

	.edge {
		position: absolute;
		top: 0;
		bottom: 0;
		width: clamp(80px, 9vw, 150px);
		display: flex;
		align-items: center;
		justify-content: center;
		opacity: 0;
		transition: opacity 0.5s ease;
	}
	.edge.left {
		left: 0;
	}
	.edge.right {
		right: 0;
	}
	.edge::before {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		width: 34vw;
		pointer-events: none;
	}
	.edge.left::before {
		left: 0;
		background: linear-gradient(
			90deg,
			rgba(0, 0, 0, 0.5) 0%,
			rgba(0, 0, 0, 0.3) 22%,
			rgba(0, 0, 0, 0.12) 52%,
			rgba(0, 0, 0, 0.03) 80%,
			rgba(0, 0, 0, 0) 100%
		);
	}
	.edge.right::before {
		right: 0;
		background: linear-gradient(
			270deg,
			rgba(0, 0, 0, 0.5) 0%,
			rgba(0, 0, 0, 0.3) 22%,
			rgba(0, 0, 0, 0.12) 52%,
			rgba(0, 0, 0, 0.03) 80%,
			rgba(0, 0, 0, 0) 100%
		);
	}
	.edge svg {
		position: relative;
	}
	.edge:hover,
	.edge:focus-visible {
		opacity: 1;
	}

	.dots {
		position: absolute;
		z-index: 2;
		left: 50%;
		bottom: 8px;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
	}
	/* an 8px dot inside a target big enough to hit */
	.dots a {
		padding: 14px 10px;
	}
	.dots span {
		display: block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: rgba(255, 248, 239, 0.38);
		transition: background 0.2s ease;
	}
	.dots a:hover span,
	.dots a[aria-current] span {
		background: #fff8ef;
	}

	/* bottom right: says the scene can be clicked, and does the same job from the keyboard */
	.hint {
		position: absolute;
		z-index: 3;
		right: clamp(16px, 3vw, 40px);
		bottom: 14px;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 8px;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		text-shadow: 0 1px 10px rgba(0, 0, 0, 0.7);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.hint:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
		border-radius: 6px;
	}
	.pulse {
		position: relative;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--accent);
	}
	.pulse::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 2px solid var(--accent);
		animation: ring 1.8s ease-out infinite;
	}
	@keyframes ring {
		from {
			transform: scale(1);
			opacity: 0.9;
		}
		to {
			transform: scale(3.2);
			opacity: 0;
		}
	}
	.touch {
		display: none;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.sheet {
		position: absolute;
		inset: 0;
		z-index: 5;
		display: flex;
		overflow-y: auto;
		padding: 24px;
		/* a click closes the details everywhere but on the words, and the pointer says so */
		cursor: pointer;
		background: rgba(13, 13, 13, 0.82);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		transform: translateY(-102%);
		visibility: hidden;
		transition:
			transform 0.6s cubic-bezier(0.3, 0.75, 0.2, 1),
			visibility 0s 0.6s;
	}
	.sheet.open {
		transform: none;
		visibility: visible;
		transition:
			transform 0.6s cubic-bezier(0.3, 0.75, 0.2, 1),
			visibility 0s;
	}
	.backdrop {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		background: none;
		border: 0;
		padding: 0;
		cursor: pointer;
	}
	/* the words themselves, as wide as each line's words and no wider; the padding fills the
	   gaps between lines without moving anything */
	.ink {
		padding-block: 5px;
		cursor: auto;
	}
	/* centred by its margins, so a card taller than the screen can still be scrolled to its top */
	.card {
		position: relative;
		margin: auto;
		max-width: 600px;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	.card.split {
		max-width: 1000px;
	}
	.cols {
		display: flex;
		align-items: center;
		gap: clamp(36px, 6vw, 84px);
	}
	.words {
		flex: 1 1 0;
		max-width: 600px;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}

	/* the diagram: a column of steps joined by arrows, with a loop back up its right side */
	.flow {
		flex: none;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 16px;
		font-family: var(--text);
		text-shadow: none;
	}
	figcaption {
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.chain {
		display: grid;
		grid-template-columns: auto auto;
		justify-content: start;
		row-gap: 18px;
	}
	.chain ol {
		display: contents;
	}
	.chain li {
		grid-column: 1;
		position: relative;
		list-style: none;
		display: flex;
		align-items: center;
		gap: 12px;
		height: 52px;
		min-width: 236px;
		padding: 0 18px 0 14px;
		border: 1.5px solid rgba(255, 255, 255, 0.22);
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.06);
		color: #fff;
	}
	/* the steps a person does, after the factory has finished */
	.chain li.human {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, transparent);
	}
	.chain li div {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}
	.chain li strong {
		font-size: 15px;
		font-weight: 700;
		line-height: 1.2;
	}
	.chain li small {
		font-size: 12.5px;
		font-weight: 500;
		line-height: 1.2;
		color: #b9b1a6;
	}
	.chain li span {
		font-size: 13px;
		font-weight: 800;
		color: var(--accent);
	}
	.chain li + li::before,
	.chain li + li::after {
		content: '';
		position: absolute;
		left: 50%;
	}
	.chain li + li::before {
		top: -17px;
		width: 2px;
		height: 10px;
		margin-left: -1px;
		background: var(--accent);
	}
	.chain li + li::after {
		top: -8px;
		margin-left: -5px;
		border: 5px solid transparent;
		border-bottom: 0;
		border-top-color: var(--accent);
	}
	.loop {
		grid-column: 2;
		position: relative;
		width: 30px;
		margin-block: 25px;
		border: 2px solid var(--accent);
		border-left: 0;
		border-radius: 0 12px 12px 0;
	}
	.loop::before {
		content: '';
		position: absolute;
		left: 0;
		top: -7px;
		border: 6px solid transparent;
		border-left: 0;
		border-right-color: var(--accent);
	}
	.loop b {
		position: absolute;
		left: 100%;
		top: 50%;
		margin-left: 10px;
		transform: translateY(-50%);
		writing-mode: vertical-rl;
		white-space: nowrap;
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #e8dfd2;
	}
	p {
		margin: 0;
		font-family: var(--text);
		font-weight: var(--body-weight);
		font-size: 18px;
		line-height: var(--body-leading);
		color: #e8dfd2;
	}
	p strong {
		font-weight: var(--bold-weight);
		color: #fff;
	}

	@media (hover: none) {
		.mouse {
			display: none;
		}
		.touch {
			display: inline;
		}
		.edge {
			opacity: 0.75;
		}
		.edge::before {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pulse::after {
			animation: none;
		}
		.track,
		.sheet,
		.sheet.open {
			transition: none;
		}
	}
	@media (max-width: 900px) {
		.cols {
			flex-direction: column;
			align-items: flex-start;
			gap: 28px;
		}
		.words {
			flex: none;
		}
	}
	@media (max-width: 760px) {
		article .when {
			position: static;
			margin: 0;
		}
		.shade {
			background: linear-gradient(
				0deg,
				rgba(13, 13, 13, 0.94) 0%,
				rgba(13, 13, 13, 0.7) 38%,
				rgba(13, 13, 13, 0) 62%
			);
		}
		.stage {
			align-items: flex-end;
			justify-content: flex-start;
			padding: 0 20px 76px;
		}
	}
</style>
