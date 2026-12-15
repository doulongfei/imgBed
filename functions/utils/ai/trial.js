import { createAIContext } from './index.js';
import { prepareAIConfig } from './config.js';
import { APIError } from '../apiResponse.js';

// Explicit admin action. Only the selected tasks are enabled in this transient copy.
// Use one attempt per task to make failures and provider costs visible.
export async function runImageTrial(body, saved, env, signal, fetcher) {
    const { image, mode, config: draft } = body;
    if (!['name', 'tags', 'both'].includes(mode) || !draft?.capabilities?.['image.name'] || !draft.capabilities['image.tags']) {
        throw new APIError('INVALID_INPUT', 'Select one or both image tasks.');
    }
    if (typeof image !== 'string' || image.length > 350000 || !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(image)) {
        throw new APIError('INVALID_IMAGE', 'Provide a JPEG preview up to 256 KiB.');
    }
    try {
        const bytes = atob(image.slice(image.indexOf(',') + 1));
        if (bytes.length > 256 * 1024 || bytes.length < 16 || !bytes.endsWith('\xff\xd9')) throw new Error();
    } catch { throw new APIError('INVALID_IMAGE', 'Invalid JPEG preview.'); }
    const wantsName = mode !== 'tags';
    const wantsTags = mode !== 'name';
    const config = await prepareAIConfig({ ...draft, enabled: true, capabilities: {
        'image.name': { ...draft.capabilities['image.name'], enabled: wantsName },
        'image.tags': { ...draft.capabilities['image.tags'], enabled: wantsTags, autoTagOnUpload: wantsTags }
    } }, saved, env, true);
    const ai = createAIContext(env, { config, fetcher });
    const started = Date.now();
    const deadlineAt = started + config.execution.requestDeadlineMs;
    const output = { requests: 0 };
    async function invoke(capability) {
        const { data } = await ai.invoke({ capability, input: { image, upload: true }, deadlineAt, signal });
        output.requests++;
        Object.assign(output, data);
    }
    if (wantsName) await invoke('image.name');
    if (wantsTags && !Array.isArray(output.tags)) await invoke('image.tags');
    return { ...output, elapsedMs: Date.now() - started };
}
