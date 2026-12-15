import { runImageTrial } from '../../../utils/ai/trial.js';
import { getAIConfig, prepareAIConfig } from '../../../utils/ai/config.js';
import { createAIContext } from '../../../utils/ai/index.js';
import { APIError, json, readJSON, errorResponse } from '../../../utils/apiResponse.js';

export async function onRequestPost(context) {
    try {
        const imageTest = new URL(context.request.url).searchParams.get('type') === 'image';
        const body = await readJSON(context.request, imageTest ? 420 * 1024 : 64 * 1024);
        const old = await getAIConfig(context.env);
        if (imageTest) return json(await runImageTrial(body, old, context.env, context.request.signal));
        // Connection checks should work before an enabled capability has a model.
        const config = body.config ? await prepareAIConfig({ ...body.config, enabled: false }, old, context.env, true) : old;
        const result = await createAIContext(context.env, { config }).invoke({ capability: 'connection.test', modelId: body.modelId, signal: context.request.signal });
        return json(result);
    } catch (error) {
        // The edge may replace gateway errors with HTML. Keep trial diagnostics as JSON
        // without treating a provider's authentication failure as a site logout.
        if (error instanceof APIError && [502, 504].includes(error.status)) {
            return errorResponse(new APIError(error.code, error.message, 422, error.details));
        }
        return errorResponse(error);
    }
}
