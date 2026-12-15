// Only activate the matching set for the configured lfdou artwork. Custom
// logos, titles and site icons retain their independent behavior.
export const brandRoot = '/file/brand/lfdou-v1/'
export function isBrandAsset(url, file) {
    return url === brandRoot + file || url === 'https://img.doufei.eu.org' + brandRoot + file
}
export function useWordmark(config) {
    return isBrandAsset(config?.logoUrl, 'lfdou-icon.png') &&
        String(config?.ownerName ?? 'lfdou').trim() === 'lfdou'
}
export function siteIcons(icon, dark) {
    const fallback = dark ? '/static/media/logo-dark.png' : '/static/media/logo.png'
    if (!isBrandAsset(icon, 'lfdou-favicon.ico')) {
        return { icon: icon || fallback, touch: icon || fallback, mask: icon || fallback }
    }
    return { icon, touch: brandRoot + 'lfdou-touch.png', mask: '/static/media/lfdou-mask.svg', branded: true }
}
