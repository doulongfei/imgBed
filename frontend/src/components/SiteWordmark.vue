<template>
    <img class="site-wordmark" :alt="alt" :src="source" :width="1036" :height="348"
         decoding="async" fetchpriority="high" @error="useLocal = true" />
</template>

<script>
import { mapGetters } from 'vuex'
import { brandRoot } from '@/utils/siteBrand'

export default {
    name: 'SiteWordmark',
    props: { alt: { type: String, default: 'lfdou' } },
    data: () => ({ useLocal: false }),
    computed: {
        ...mapGetters(['useDarkMode']),
        source() {
            const file = this.useDarkMode ? 'lfdou-logo-dark.svg' : 'lfdou-logo-light.svg'
            return (this.useLocal ? '/static/media/' : brandRoot) + file
        }
    }
}
</script>

<style scoped>
.site-wordmark {
    display: inline-block;
    vertical-align: middle;
    width: auto;
    height: clamp(42px, 6.2vh, 60px);
    filter: drop-shadow(0 1px 5px rgba(255,255,255,.55));
}
html.dark .site-wordmark { filter: drop-shadow(0 1px 5px rgba(0,0,0,.55)); }
@media (max-width: 768px), (max-height: 600px) {
    .site-wordmark { height: 38px; }
}
</style>
