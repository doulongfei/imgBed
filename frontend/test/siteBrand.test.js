import { describe, expect, it } from 'vitest'
import { reactive, nextTick } from 'vue'
import { mountTemplate } from './helpers/renderTemplate'
import SiteWordmark from '@/components/SiteWordmark.vue'
import { brandRoot, useWordmark, siteIcons } from '@/utils/siteBrand'

describe('lfdou branding', () => {
    it('respects custom owners, logo overrides and custom favicons', () => {
        const logoUrl = 'https://img.doufei.eu.org' + brandRoot + 'lfdou-icon.png'
        expect(useWordmark({ ownerName: 'lfdou', logoUrl })).toBe(true)
        expect(useWordmark({ ownerName: 'other', logoUrl })).toBe(false)
        expect(useWordmark({ ownerName: 'lfdou', logoUrl: '/other.png' })).toBe(false)
        expect(siteIcons('/my.ico', true)).toEqual({icon:'/my.ico', touch:'/my.ico', mask:'/my.ico'})
        expect(siteIcons(brandRoot + 'lfdou-favicon.ico', true).touch).toBe(brandRoot + 'lfdou-touch.png')
    })
    it('changes the wordmark on theme switches and keeps a local fallback', async () => {
        const getters = reactive({useDarkMode:false})
        const page = mountTemplate(SiteWordmark, 'src/components/SiteWordmark.vue', {
            globals: {$store:{getters}}, props:{alt:'lfdou'}
        })
        try {
            const image = page.find('img')
            expect(image.getAttribute('src')).toBe(brandRoot + 'lfdou-logo-light.svg')
            getters.useDarkMode = true
            await nextTick()
            expect(image.getAttribute('src')).toBe(brandRoot + 'lfdou-logo-dark.svg')
            image.dispatchEvent(new Event('error'))
            await nextTick()
            expect(image.getAttribute('src')).toBe('/static/media/lfdou-logo-dark.svg')
            expect(image.getAttribute('alt')).toBe('lfdou')
        } finally { page.unmount() }
    })
})
