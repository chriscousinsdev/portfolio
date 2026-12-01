import type { SceneName } from '$lib/scenes';

export type Project = {
	scene: SceneName;
	/* path of the project's page, with its trailing slash */
	href: string;
	title: string;
	when: string;
	/* **double stars** mark words shown in bold */
	details: string;
	/* a small diagram shown beside the details: steps in order, and optionally a loop
	   from one step back to an earlier one (both counted from 0) */
	flow?: {
		title: string;
		/* `human` marks a step done by a person rather than by the factory */
		steps: { name: string; note: string; human?: boolean }[];
		loop?: { from: number; to: number; label: string };
	};
};

/* The home page is the first project; the rest follow in this order. */
export const projects: Project[] = [
	{
		scene: 'kickoff',
		href: '/',
		title: 'Rust Kickoff 2',
		when: 'Late 2025 - June 2026',
		details:
			"Rust Kickoff 2, kick.com's 4 day content creator tournament, with 10 teams fighting against each other for **$100,000**. Alongside a team of 2 engineers, I built the custom servers & plugins (C#) that ran the tournament. This was possible largely due to our advances in Spec Driven Development and specialized toolsets & custom MCPs. Over the four days Rust set a Kick record of **311,000** peak viewers, with **15 million hours** watched across **231** channels",
		flow: {
			title: 'Spec Driven Development',
			steps: [
				{ name: 'Spec', note: 'What the plugin must do' },
				{ name: 'Plan', note: 'Spec split into tasks' },
				{ name: 'Code', note: 'Agents with custom tools and MCPs' },
				{ name: 'Test', note: 'Built and tested to the spec' },
				{ name: 'Agent review', note: 'Checked against the spec' },
				{ name: 'Human review', note: 'An engineer signs it off', human: true },
				{ name: 'Deploy', note: 'Onto the event servers', human: true }
			],
			loop: { from: 4, to: 2, label: 'Until it meets the spec' }
		}
	},
	{
		scene: 'sanlam',
		href: '/sanlam/',
		title: 'Sanlam Payments Orchestration',
		when: 'August 2026 - Current',
		details:
			"Sanlam's in-house payments orchestration platform, designed to allow its businesses to move money to customers and merchants alike. I was responsible for implementing a testing standard, that expanded into a full CICD flow, allowing for up to an **80% decrease** in deployment time, and strict coverage gates to ensure all the necessary code is tested. The new system improves performance drastically, going from **minute long** payment flows to a target of under **200ms** end to end. Alongside that, I've created connectors in Rust to interface with the opensource Hyperswitch stack"
	}
];

export const links = [
	{ label: 'GITHUB', href: 'https://github.com/chriscousinsdev' },
	{ label: 'LINKEDIN', href: 'https://www.linkedin.com/in/chriscousinsdev/' },
	{ label: 'EMAIL', href: 'mailto:chriscousinsdev@gmail.com' },
	{ label: 'CV (On Request)', href: 'mailto:chriscousinsdev@gmail.com' }
];
