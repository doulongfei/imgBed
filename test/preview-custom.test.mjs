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

import { namingAvailable } from '../functions/utils/ai/config.js';
import { dailyFeedUrl, onRequest as feed } from '../functions/api/vpn/index.js';
import { branding } from '../functions/utils/custom/branding.js';

test('joint naming and tagging share a single thumbnail, request and encrypted credential', async () => {
    const input = fixture();
    Object.assign(input.capabilities['image.tags'], { enabled:true, autoTagOnUpload:true, modelId:'m', preferredTags:['雪山'] });
    Object.assign(input.capabilities['image.name'], { language:'en', maxLength: 10 });
    const config = await prepareAIConfig(input, defaultAIConfig(), env);
    assert.equal(namingAvailable(config, env), true);
    assert.equal(namingAvailable(config, {}), false);
    let prompt, calls = 0;
    const ai = createAIContext(env, { config, fetcher: async (_, init) => {
        calls++;
        prompt = JSON.parse(init.body).messages[0].content[0].text;
        return Response.json({ choices: [{message: {content:'{"filename":"SNOW Peak View.JPG","tags":["雪山","蓝天"]}'}}] });
    }});
    const result = await chooseName(env, { size: 1 }, 'image/jpeg', {width:2,height:2}, ai, async () => 'preview');
    assert.equal(calls, 1);
    assert.match(prompt, /English/);
    assert.match(prompt, /雪山/);
    assert.deepEqual(result, { type:'origin', stem:'snow-peak', tags:['雪山','蓝天'] });
    const manual = await ai.invoke({ capability:'image.name', input:{ image:'preview' } });
    assert.deepEqual(manual.data, {stem:'snow-peak'});
    assert.doesNotMatch(prompt, /雪山/);
});

test('mixed model, disabled combination and malformed tags keep standalone naming', async () => {
    const input = fixture();
    input.models.push({...input.models[0], id:'other'});
    Object.assign(input.capabilities['image.tags'], { enabled:true, autoTagOnUpload:true, modelId:'m' });
    input.capabilities['image.name'].lowercase = false;
    for (const [id, combine, joint] of [['other',true,false],['m',false,false],['m',true,true]]) {
        input.capabilities['image.tags'].modelId = id;
        input.capabilities['image.name'].combineTags = combine;
        const config = await prepareAIConfig(input, defaultAIConfig(), env);
        let prompt;
        const ai = createAIContext(env, { config, fetcher: async (_, init) => {
            prompt = JSON.parse(init.body).messages[0].content[0].text;
            return Response.json({ choices:[{message:{content:'{"filename":"Test","tags":"wrong"}'}}] });
        } });
        const result = await ai.invoke({ capability:'image.name', input:{ image:'preview', upload:true } });
        assert.deepEqual(result.data, {stem:'Test'});
        assert.equal(prompt.includes('"tags"'), joint);
    }
    for (const override of [{language:'bad'}, {maxLength: 0}, {maxLength: 900}]) {
        const next = structuredClone(input);
        Object.assign(next.capabilities['image.name'], override);
        await assert.rejects(prepareAIConfig(next, defaultAIConfig(), env));
    }
});

test('personal defaults omit legacy background fields and preserve configurable public links', () => {
    assert.equal(branding.ownerName, 'lfdou');
    assert.equal(branding.disableFooter, true);
    assert.ok(!('uploadBkImg' in branding || 'loginBkImg' in branding || 'bkInterval' in branding));
});

test('feed supports both formats, rejects non-numeric IDs and follows the current year', async () => {
    const date = new Date('2026-01-02T11:00:00Z');
    assert.equal(dailyFeedUrl('2','v2ray',date),'https://clash-meta.github.io/uploads/2026/01/2-20260102.txt');
    assert.match(dailyFeedUrl('0',null,date), /0-20260102.yaml$/);
    assert.equal((await feed({request:new Request('https://example.org/api/vpn?sub=bad')})).status,400);
});
