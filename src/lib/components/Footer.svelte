<script lang="ts">
    const linkedin = '/assets/linkedin.png'
    const email = '/assets/mail.png'
    const github = '/assets/github.png'

    const footerItems = [
        { name: "linkedin", logo: linkedin, link: "https://www.linkedin.com/in/chriscousinsdev/" },
        { name: "email", logo: email, link: "mailto:chriscousinsdev@gmail.com" },
        { name: "github", logo: github, link: "https://github.com/chriscousinsdev" },
    ]
</script>

<div class="fixed bottom-0 left-1/2 -translate-x-1/2 xl:left-0 xl:translate-x-0 z-0 flex flex-wrap justify-center xl:justify-start gap-x-10 gap-y-3 px-6 pb-3 [backface-visibility:hidden] w-full lg:w-auto">
    {#each footerItems as footerItem}
    <a href={footerItem.link}>
        <div class="flex justify-center items-center space-x-1">
            <img 
                alt={`${footerItem.name} logo`} src={footerItem.logo} 
                class={`aspect-auto h-4 w-auto`} 
            />
            <span class="font-bold text-sm">{footerItem.name}</span>
        </div>
    </a>
    {/each}
</div>

