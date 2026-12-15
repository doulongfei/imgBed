import { createAIContext } from './index.js';
import { jointUpload } from './config.js';

export async function chooseName(env, file, mime, dimensions, { mode = 'ai', fallbackType, ai = createAIContext(env), makeImage } = {}) {
    // A web upload carries its ordinary filename rule even if config lookup fails.
    const ordinary = ['default', 'origin', 'index', 'short'].includes(fallbackType) ? fallbackType : null;
    let fallback = ordinary || 'default';
    try {
        const config = await ai.getConfig();
        const options = config.capabilities['image.name'];
        if (mode !== 'ai' && (!config.enabled || !options?.enabled || options.autoNameOnUpload !== true)) return {};
        if (!ordinary) fallback = options?.fallbackNameType || fallback;
        const { width, height } = dimensions || {};
        if (!config.enabled || !options?.enabled || !file ||
            !['image/jpeg', 'image/png', 'image/webp'].includes(mime) ||
            file.size > 12 * 1024 * 1024 || !(width > 0 && height > 0 && width * height <= 12000000)) {
            return { type: fallback };
        }
        const deadlineAt = Date.now() + config.execution.requestDeadlineMs;
        const image = await (makeImage || (await import('./thumbnail.js')).thumbnail)(file, mime, config.imageInput);
        const joint = jointUpload(config);
        const attempts = joint ? 1 : options.maxRetries;
        for (let i = 0; i < attempts && deadlineAt - Date.now() >= 1000; i++) {
            try {
                const result = await ai.invoke({ capability: 'image.name', input: { image, upload: true }, deadlineAt });
                if (joint && !Array.isArray(result.data.tags)) return { type: 'origin', ...result.data, jointAttempted: true };
                return { type: 'origin', ...result.data };
            } catch (error) {
                // A joint attempt consumes the entire upload inference budget, even on timeout.
                if (joint) return { type: fallback, jointAttempted: true };
                if (!['TIMEOUT', 'INVALID_RESPONSE', 'PROVIDER_UNAVAILABLE', 'PROVIDER_ERROR'].includes(error.code)) break;
            }
        }
    } catch { /* optional naming must never prevent the upload */ }
    return { type: fallback };
}
