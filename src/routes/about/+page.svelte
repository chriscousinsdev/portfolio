<script lang="ts">
	import SceneCanvas from '$lib/components/SceneCanvas.svelte';
	import { links } from '$lib/projects';
</script>

<svelte:head>
	<title>About · chriscousinsdev</title>
	<meta
		name="description"
		content="About Chris Cousins, software engineer, and where to find him."
	/>
</svelte:head>

<div class="page">
	<SceneCanvas scene="about" warm="kickoff" />
	<div class="shade" aria-hidden="true"></div>

	<nav aria-label="Main">
		<a href="/">projects</a>
	</nav>

	<main class="stage">
		<div class="column">
			<div class="intro">
				<div class="label">ABOUT</div>
				<h1>Jnr. Software Engineer</h1>
				<p>
					A Cape Town based, backend software engineer (who's actually done a fair bit of frontend),
					and loves building highly optimized, efficient software
				</p>
			</div>

			<ul aria-label="Links">
				{#each links as link (link.label)}
					<li><a href={link.href}>{link.label}</a></li>
				{/each}
			</ul>
		</div>
	</main>
</div>

<style>
	.page {
		position: relative;
		min-height: 100vh;
		min-height: 100dvh;
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}
	.shade {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(
			270deg,
			rgba(13, 13, 13, 0.9) 0%,
			rgba(13, 13, 13, 0.72) 30%,
			rgba(13, 13, 13, 0.25) 50%,
			rgba(13, 13, 13, 0) 62%
		);
	}
	nav {
		position: relative;
		display: flex;
		justify-content: center;
		padding: 20px 20px 0;
	}
	nav a {
		font-weight: 700;
		font-size: 18px;
		padding: 12px 16px;
	}
	.stage {
		position: relative;
		flex: 1;
		min-height: 548px;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		padding: 0 clamp(24px, 5vw, 80px) 72px 20px;
		text-shadow: 0 1px 14px rgba(0, 0, 0, 0.6);
	}
	.column {
		max-width: 520px;
		display: flex;
		flex-direction: column;
		gap: 36px;
	}
	.intro {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.label {
		font-size: 14px;
		font-weight: 700;
		letter-spacing: 0.14em;
		color: #f08fb8;
	}
	h1 {
		margin: 0;
		font-size: clamp(44px, 5.6vw, 84px);
		font-weight: 900;
		line-height: 0.95;
		letter-spacing: -0.03em;
	}
	p {
		margin: 0;
		font-size: 19px;
		line-height: 1.6;
		color: #e8dfd2;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 36px;
		width: 564px;
		max-width: calc(100vw - 40px);
	}
	li a {
		display: inline-block;
		font-size: 22px;
		font-weight: 700;
		padding: 10px 0;
	}
	li a:hover {
		text-decoration: underline;
	}

	@media (max-width: 760px) {
		.shade {
			background: linear-gradient(
				0deg,
				rgba(13, 13, 13, 0.96) 0%,
				rgba(13, 13, 13, 0.82) 46%,
				rgba(13, 13, 13, 0) 68%
			);
		}
		.stage {
			align-items: flex-end;
			justify-content: flex-start;
			padding: 0 20px 40px;
		}
	}
</style>
