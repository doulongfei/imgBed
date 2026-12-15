import test from 'node:test';
import assert from 'node:assert/strict';
import { previewBucket, PREVIEW_LIMIT } from '../functions/utils/previewKV.js';
import { defaultAIConfig, prepareAIConfig, publicAIConfig } from '../functions/utils/ai/config.js';
import { createAIContext } from '../functions/utils/ai/index.js';
import { chooseName } from '../functions/utils/ai/naming.js';
import { capabilities } from '../functions/utils/ai/capabilities.js';

const env = { AI_CONFIG_SECRET: 'test-only-'.repeat(5) };
function fixture() {
    const config = defaultAIConfig();
    config.enabled = true;
    config.providers = [{ id: 'p', protocol: 'openai-compatible', name: 'p', baseUrl: 'https://example.org/v1/chat/completions', apiKey: 'test-only-key' }];
    config.models = [{ id: 'm', providerId: 'p', model: 'vision', vision: true, structuredOutput: 'json' }];
    config.capabilities['image.tags'].enabled = false;
    Object.assign(config.capabilities['image.name'], { enabled: true, modelId: 'm', fallbackNameType: 'short' });
    return config;
}
test('naming uses independent options, encrypted provider and a single completion suffix', async () => {
    const config = await prepareAIConfig(fixture(), defaultAIConfig(), env);
    assert.ok(!JSON.stringify(publicAIConfig(config, env)).includes('test-only-key'));
    let calls = 0;
    const ai = createAIContext(env, { config, fetcher: async (url, init) => {
        calls++;
        assert.equal(url, 'https://example.org/v1/chat/completions');
        assert.equal(init.headers.Authorization, 'Bearer test-only-key');
        return Response.json({ choices: [{message: {content: calls === 1 ? '../bad' : '{"filename":"湖畔 夕阳.png"}'}}] });
    }});
    const result = await chooseName(env, {size: 10}, 'image/png', {width: 12,height: 12}, ai, async () => 'data:image/jpeg;base64,AA==');
    assert.equal(result.stem, '湖畔-夕阳');
    assert.equal(calls, 2);
    assert.deepEqual(await chooseName(env, {size: 10}, 'text/plain', null, ai), {type:'short'});
});
test('unsafe or blank model output is rejected and fallback never recurses', async () => {
    for (const value of ['../file','/foo','a\\b','...','']) assert.throws(() => capabilities['image.name'].parse(value));
    const config = fixture();
    config.capabilities['image.name'].fallbackNameType = 'ai';
    await assert.rejects(prepareAIConfig(config, defaultAIConfig(), env));
    assert.equal((await chooseName(env, null, '', null, {getConfig: async () => {throw new Error()}})).type, 'default');
});
test('preview bucket is namespaced and enforces range reads, size and delete', async () => {
    const data = new Map();
    const bucket = previewBucket({
        put: async (k,value,o) => data.set(k, {value, ...o}),
        getWithMetadata: async k => data.get(k) || {value:null},
        delete: async k => data.delete(k)
    });
    await bucket.put('demo','hello');
    assert.ok(data.has('manage@preview@objects@demo'));
    const item = await bucket.get('demo',{range:{offset:1,length:2}});
    assert.equal(await new Response(item.body).text(),'el');
    await assert.rejects(bucket.put('large',new Uint8Array(PREVIEW_LIMIT+1)));
    await bucket.delete('demo');
    assert.equal(await bucket.get('demo'),null);
});
