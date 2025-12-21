<svelte:head>
    <title>chriscousinsdev</title> 
</svelte:head>

<script lang="ts">
	import { onMount } from 'svelte';
    import MovePageArrow from '$lib/components/MovePageArrow.svelte';
    import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';

    const computer_icon = '/assets/computer.webp'
    const bio_icon = '/assets/bio.webp'
    const books_icon = '/assets/books.webp'
    const linkedin_icon = '/assets/linkedin.png'
    const email_icon = '/assets/mail.png'
    const github_icon = '/assets/github.png'
    const cv_icon = '/assets/cv.png'

    const phrases = ["software engineer", "solving problems", "debugging code"]
    const TYPING_SPEED = 110;
    const DELETING_SPEED = 50;
    const FINISHED_DELAY = 4000;
    const START_DELAY = 300;

    let sectionContainer: HTMLDivElement;
    let linksContainer: HTMLDivElement;
    let sections: NodeListOf<HTMLElement>;
    let currentSection = page.state.links ? 2 : -1;
    let rotation = page.state.links ? 180 : 0;
    let isScrolling = false;
    let startPointerY = 0;

    onMount(() => {
        sections = sectionContainer.querySelectorAll("section");
        window.addEventListener("wheel", handleWheel, { passive: false })
        window.addEventListener("pointermove", handlePointerMove, { passive: false })
        window.addEventListener("pointerdown", handlePointerDown, { passive: false })
        typeWords()

        currentSection = page.state.links ? 2 : 0;
    })
    
    afterNavigate(() => {
        // check links state and scroll to section if true
        if (page.state.links) {
            linksContainer.scrollIntoView({ behavior: 'smooth' });
            rotation = 180;
            currentSection = 2;
        }
    })

    const handleArrowForwardClick = () => {
        if (isScrolling) return;
        isScrolling = true;
        //update visible section and arrow direction
        currentSection !== 2 ? currentSection++ : currentSection = 0
        rotation = currentSection === 2 ? 180 : 0;
        scrollToSection()
    }

    const handleWheel = (event: WheelEvent) => {
        event.preventDefault();
        if (isScrolling) return;
        isScrolling = true;
        
        if (event.deltaY > 0) {
            //scrolling down
            if (currentSection < sections.length - 1) currentSection++;
        } else {
            //scrolling up
            if (currentSection > 0) currentSection--;
        }

        rotation = currentSection === 2 ? 180 : 0;
        scrollToSection()
    } 

    const handlePointerDown = (event: PointerEvent) => {
        if (event.pointerType !== 'touch') return;
        startPointerY = event.clientY;
    }
    
    const handlePointerMove = (event: PointerEvent) => {
        event.preventDefault();
        if (isScrolling || event.pointerType !== 'touch') return;
        isScrolling = true;
        const deltaY = event.clientY - startPointerY
        if (deltaY < 0) {
            //scrolling down
            if (currentSection < sections.length - 1) currentSection++;
        } else {
            //scrolling up
            if (currentSection > 0) currentSection--;
        }
        rotation = currentSection === 2 ? 180 : 0;
        scrollToSection()
    }

    const scrollToSection = () => {
        const selectedSection = sections.item(currentSection)
        if (!selectedSection) return

        let offset = 0;
        if (currentSection === 0) offset = 88

        //scroll to the relevant section using navbar offset
        const rect = selectedSection.getBoundingClientRect();
        const scrollPosition = window.scrollY + rect.top - offset;

        window.scrollTo({ top: scrollPosition, behavior: "smooth" });

        //debounce multiple scrolls
        setTimeout(() => {
            isScrolling = false;
        }, 500)
    }

    let typedText: HTMLHeadingElement;
    let wordIndex = 0;
    let charIndex = 0;
    let isDeleting = false;

    const typeWords = () => {
        const currentWord = phrases[wordIndex] + '.';
        if (!isDeleting) {
            charIndex++;
            if (charIndex === currentWord.length) {
                setTimeout(() => {
                    isDeleting = true;
                    typeWords();
                }, FINISHED_DELAY);
                return;
            }
        } else {
            if (charIndex >= 0) charIndex--;
            else {
                isDeleting = false;
                wordIndex = (wordIndex + 1) % phrases.length;
                setTimeout(() => {
                    typeWords()
                }, START_DELAY)
                return;
            }
        }

        const partialText = currentWord.slice(0, charIndex + 1);
        if (!typedText) return;

        const words = partialText.split(" ")
        const firstWord = words[0] ?? ""
        const secondWord = words[1] ?? ""
        typedText.innerHTML = `${firstWord} <span class="text-cyanblue">${secondWord}</span>`

        let delay = isDeleting ? DELETING_SPEED : TYPING_SPEED;
        setTimeout(typeWords, delay);
    }

	const getTransformClasses = (sectionIndex: number, currentSection: number) => {
        return currentSection === sectionIndex ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-6 scale-90"
    }

    const isBooksActive = (currentSectionIndex: number) => currentSectionIndex === 1 || currentSectionIndex === 2
</script>

<div class="flex flex-col min-h-screen z-0 scroll-smooth scrollbar-hidden relative touch-pinch-zoom" bind:this={sectionContainer}>
    <MovePageArrow onClickHandler={handleArrowForwardClick} rotation={rotation}/>
    <!-- first section, fullpage, landing -->
    <section class="min-h-[100dvh] pb-20 xl:pb-24 flex flex-col xl:flex-row justify-center items-center xl:gap-x-20 relative z-0 pointer-events-none">
        <div class="bg-tv aspect-square w-32 lg:w-72 blur-[100px] absolute top-1/2 left-1/2 xl:left-1/4 -translate-x-1/2 -translate-y-1/2 xl:-mt-6 -mt-28 xl:ml-6"></div>
        <img
            alt="a large computer"
            src={computer_icon}
            class={`w-[min(80vw,575px)] relative z-10 transition-all duration-700 ease-in-out ${getTransformClasses(0, currentSection)}`}
            fetchpriority="high"
            decoding="async"
        />
        <div class="flex flex-col gap-y-4 -mt-2 lg:mt-0 text-center lg:text-left">
            <h1>chriscousinsdev</h1>
            <div class="flex items-end justify-center lg:items-center lg:justify-start">
                <h2 bind:this={typedText} class="h-8 lg:h-16">software engineer.</h2>
                <span class="w-[1ch] animate-blink text-xl lg:text-5xl">|</span>
            </div>
        </div>
    </section>
    <!-- second section, fullpage, about me and my work subsections -->
    <section class="grid grid-cols-1 xl:grid-cols-[0.9fr_1.1fr] xl:grid-rows-2 gap-y-0 xl:gap-y-0 xl:gap-x-20 min-h-[100dvh]">
        <div class="flex flex-col justify-center space-y-2 order-0 xl:order-1 items-center xl:items-end">
            <h3>about me</h3>
            <h5>some of my skills & interests</h5>
        </div>
        <div class="flex items-start justify-center xl:items-center xl:justify-start order-1 xl:order-0">
            <img alt="a block of code" src={bio_icon} class="w-[min(80vw,575px)] transition-all duration-700 ease-in-out ${getTransformClasses(1, currentSection)}"/>
        </div>
        <div class="order-2 flex flex-col justify-center items-center xl:items-end space-y-2">
            <h3>my work</h3>
            <h5>experience and past positions</h5>
        </div>
        <div class="order-3 xl:order-2 flex items-start xl:items-center justify-center xl:justify-start">
            <a href="work">
                <img alt="a stack of books" src={books_icon} class="w-[min(60vw,300px)] transition-all duration-700 ease-in-out ${getTransformClasses(isBooksActive(currentSection) ? 1 : -1, 1)}"/>
            </a>
        </div>
    </section>
    <!-- third section, halfpage, links subsection -->
    <section class="min-h-[50dvh] flex items-center justify-center px-6">
        <div class="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-y-10 lg:gap-y-0 lg:gap-x-20 items-center">
            <div class="flex flex-col items-center text-center lg:items-end lg:text-right" id="links" bind:this={linksContainer}>
                <h3 class="leading-none">my links</h3>
                <h5 class="mt-2">feel free to reach out</h5>
            </div>
            <div class="flex justify-center lg:justify-start">
                <div class="grid grid-cols-[auto_1fr] gap-x-5 sm:gap-x-6 gap-y-5 sm:gap-y-6 items-center">
                    <img src={linkedin_icon} alt="LinkedIn" class="w-7 h-7 sm:w-8 sm:h-8" />
                    <a href="https://www.linkedin.com/in/chriscousinsdev/" class="text-xl sm:text-2xl font-bold">linkedin</a>

                    <img src={email_icon} alt="Email" class="w-7 h-7 sm:w-8 sm:h-8" />
                    <a href="mailto:chriscousinsdev@gmail.com" class="text-xl sm:text-2xl font-bold">email</a>

                    <img src={github_icon} alt="GitHub" class="w-7 h-7 sm:w-8 sm:h-8" />
                    <a href="https://github.com/chriscousinsdev" class="text-xl sm:text-2xl font-bold">github</a>

                    <img src={cv_icon} alt="CV" class="w-7 h-7 sm:w-8 sm:h-8" />
                    <a href="mailto:chriscousinsdev@gmail.com" class="text-xl sm:text-2xl font-bold">cv (on request)</a>
                </div>
            </div>
        </div>
    </section>
</div>