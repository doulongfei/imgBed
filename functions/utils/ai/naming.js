import { createAIContext } from './index.js';

export async function chooseName(env, file, mime, dimensions, ai = createAIContext(env), makeImage) {
    let fallback = 'default';
    try {
        const config = await ai.getConfig();
        const options = config.capabilities['image.name'];
        fallback = options?.fallbackNameType || fallback;
        const { width, height } = dimensions || {};
        if (!config.enabled || !options?.enabled || !file ||
            !['image/jpeg', 'image/png', 'image/webp'].includes(mime) ||
            file.size > 12 * 1024 * 1024 || !(width > 0 && height > 0 && width * height <= 12000000)) {
            return { type: fallback };
        }
        const deadlineAt = Date.now() + config.execution.requestDeadlineMs;
        const image = await (makeImage || (await import('./thumbnail.js')).thumbnail)(file, mime, config.imageInput);
        for (let i = 0; i < options.maxRetries && deadlineAt - Date.now() >= 1000; i++) {
            try {
                const result = await ai.invoke({ capability: 'image.name', input: { image, upload: true }, deadlineAt });
                return { type: 'origin', ...result.data };
            } catch (error) {
                if (!['TIMEOUT', 'INVALID_RESPONSE', 'PROVIDER_UNAVAILABLE', 'PROVIDER_ERROR'].includes(error.code)) break;
            }
        }
    } catch { /* optional naming must never prevent the upload */ }
    return { type: fallback };
}
