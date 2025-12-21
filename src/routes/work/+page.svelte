<svelte:head>
    <title>chriscousinsdev</title> 
</svelte:head>

<script lang="ts">
	import { onMount } from "svelte";
	import MovePageArrow from "$lib/components/MovePageArrow.svelte";
	import { createScrollController } from "$lib/scroll/CreateScrollController";

	type WorkRole = {
		title: string;
		dateRange: string;
	};

	type WorkExperience = {
		backgroundImagePath: string;
		logoImagePath: string;
		logoAltText: string;
		companyWordmarkText?: string;
		roles: WorkRole[];
	};

	const work: WorkExperience[] = [
		{
			backgroundImagePath: "/assets/work/dariel_background.webp",
			logoImagePath: "/assets/work/dariel_logo.webp",
			logoAltText: "Dariel logo",
			roles: [
				{
					title: "Junior Software Engineer",
					dateRange: "Jan 2026 - Current"
				}
			]
		},
		{
			backgroundImagePath: "/assets/work/l&l_background.webp",
			logoImagePath: "/assets/work/l&l_logo.webp",
			logoAltText: "L&L Interactive logo",
			roles: [
				{
					title: "Part Time System Engineer (Remote)",
					dateRange: "Dec 2023 - Current"
				},
				{
					title: "Part Time Customer Support (Remote)",
					dateRange: "Apr 2021 - Dec 2023"
				}
			]
		}
	];

	let sectionContainer: HTMLDivElement;
	let sections: NodeListOf<HTMLElement>;
	let currentSection = 0;
	let rotation = 0;
	let isScrolling = false;

	let scrollController: ReturnType<typeof createScrollController>;
	
	onMount(() => {
		sections = sectionContainer.querySelectorAll("section");
	
		scrollController = createScrollController({
			getSections: () => sections,
			getNavbarOffsetPixels: (currentSectionIndex) => currentSectionIndex === 0 ? 88 : 0,
			getRotationDegrees: (currentSectionIndex, sectionCount) => currentSectionIndex === sectionCount - 1 ? 180 : 0,
			setCurrentSectionIndex: (sectionIndex) => { currentSection = sectionIndex },
			setRotationDegrees: (rotationDegrees) => { rotation = rotationDegrees },
			getIsScrolling: () => isScrolling,
			setIsScrolling: (nextIsScrolling) => { isScrolling = nextIsScrolling },
			getCurrentSectionIndex: () => currentSection
		});
		
		scrollController.attach();

		return () => {
			scrollController.detach();
		}
	});

	const handleArrowForwardClick = () => {
		scrollController?.snapForward();
	};

	const getTransformClasses = (sectionIndex: number) => sectionIndex === currentSection ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-6 scale-[0.98]"
</script>

<div class="flex flex-col min-h-screen z-0 scroll-smooth scrollbar-hidden relative touch-none overscroll-none -mt-[56px] lg:-mt-[88px]" bind:this={sectionContainer}>
	<MovePageArrow onClickHandler={handleArrowForwardClick} rotation={rotation} />
	{#each work as experience, experienceIndex}
		<section class="min-h-[100dvh] relative overflow-hidden pb-2">
			<!-- background -->
			<img
				src={experience.backgroundImagePath}
				alt=""
				aria-hidden="true"
				class={`absolute inset-x-0 lg:-top-[88px] lg:h-[calc(100%+88px)] -top-[56px] h-[calc(100%+56px)] w-full object-cover blur-[10px] opacity-50 transition-transform duration-700 ease-in-out will-change-transform ${experienceIndex === currentSection ? "scale-105" : "scale-110"}`}
			/>
			<!-- page tracking -->
			<div class="fixed right-6 top-1/2 -translate-y-1/2 z-40 flex flex-col gap-y-3">
				{#each work as _, dotIndex}
					<span class={`h-2 w-2 rounded-full ${dotIndex === currentSection ? "bg-offwhite" : "bg-offwhite/25"}`}></span>
				{/each}
			</div>
            <h1 class="fixed top-[56px] lg:top-[88px] left-0 right-0 z-50 text-center text-4xl font-extrabold tracking-tight text-offwhite sm:text-5xl lg:text-6xl pointer-events-none">
                my experience
            </h1>

			<!-- experience info -->
            <div class="w-full relative z-10 min-h-[100dvh]">
                <div class={`absolute inset-0 flex items-center justify-center transition-all duration-700 ease-in-out will-change-transform ${getTransformClasses(experienceIndex)}`}>
                    <div class="flex min-h-[100dvh] w-full flex-col items-center justify-center gap-y-14 px-4 sm:px-6 lg:px-10 xl:flex-row xl:gap-x-40 xl:gap-y-0">
                        <div class="flex items-center justify-center gap-x-6">
                            <img
                                alt={experience.logoAltText}
                                src={experience.logoImagePath}
                                class="w-[min(60vw,280px)] sm:w-[min(60vw,360px)] xl:w-[380px] object-contain"
                            />
                        </div>

						<!-- roles info-->
                        <div class="grid w-full max-w-xl grid-cols-[auto_1fr] gap-x-4 sm:gap-x-6 pl-6">
                        {#each experience.roles as role, roleIndex}
                            <div class="flex flex-col items-center">
                                <div class={`h-[20px] w-[20px] rounded-full border-4 border-offwhite ${roleIndex === 0 ? "bg-transparent" : "bg-offwhite"}`}></div>
                                <div class={`w-1 flex-1 ${roleIndex === experience.roles.length - 1 ? "bg-gradient-to-b from-offwhite to-transparent" : "bg-offwhite"}`}></div>
                            </div>

                            <div class="pb-8 last:pb-0 text-offwhite -mt-3">
                                <div
                                    class={`tracking-tight ${
                                        roleIndex === 0
                                            ? "font-extrabold text-2xl sm:text-3xl"
                                            : roleIndex === 1
                                                ? "font-bold text-xl sm:text-2xl"
                                                : "font-bold text-base sm:text-lg"
                                    }`}
                                >
                                    {role.title}
                                </div>
                                <div
                                    class={`font-medium tracking-tight ${
                                        roleIndex === 0
                                            ? "text-lg sm:text-xl"
                                            : roleIndex === 1
                                                ? "text-base sm:text-lg"
                                                : "text-xs sm:text-sm"
                                    }`}
                                >
                                    {role.dateRange}
                                </div>
                            </div>
                        {/each}
                    </div>
                    </div>
                </div>
			</div>
		</section>
	{/each}
</div>
