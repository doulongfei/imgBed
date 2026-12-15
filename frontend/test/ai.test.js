import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/fetchWithAuth', () => ({ default: vi.fn() }));
import fetchWithAuth from '@/utils/fetchWithAuth';
import { suggestFilename, apiJSON, aiErrorText, applyTagSuggestions, generateTagSuggestions, makeImagePreview } from '@/utils/aiTags';
import zh from '@/locales/zh-CN.json';
import en from '@/locales/en.json';
import { nextTick } from 'vue';
import { mountTemplate } from './helpers/renderTemplate';
import AIImageTrial from '@/components/config/AIImageTrial.vue';
import SysCogAI from '@/components/config/SysCogAI.vue';

beforeEach(() => {
    fetchWithAuth.mockReset();
});

describe('AI requests and suggestions', () => {
    it('shows the provider status and localized diagnostics instead of a gateway error', async () => {
        for (const locale of [zh, en]) {
            for (const code of ['PROVIDER_REQUEST', 'PROVIDER_MODEL', 'PROVIDER_QUOTA', 'PROVIDER_RATE_LIMIT', 'PROVIDER_AUTH', 'PROVIDER_FORBIDDEN']) {
                expect(locale.aiErrors[code]).toBeTruthy();
            }
            const error = { code: 'PROVIDER_REQUEST', details: { status: 400, code: 'unsupported_parameter' } };
            fetchWithAuth.mockResolvedValueOnce(Response.json({ error }, { status: 422 }));
            const result = await apiJSON('/api/manage/ai/test').catch(e => e);
            const lookup = key => locale.aiErrors[key.split('.')[1]];
            const message = aiErrorText(result, (key, vars) => lookup(key).replace('{status}', vars?.status), lookup);
            expect(message).toContain('HTTP 400');
            expect(message).toContain('unsupported_parameter');
        }
    });
    it('suggests a display name without changing the object key or writing metadata', async () => {
        const file = { name: 'original/a.png', metadata: { FileName: 'Test.PNG' } };
        fetchWithAuth.mockResolvedValueOnce(Response.json({ results: [{ fileId: file.name, stem: '蓝天' }] }));
        const prepare = async () => new Blob(['preview']);
        expect(await suggestFilename(file, undefined, prepare)).toBe('蓝天.PNG');
        expect(file.metadata.FileName).toBe('Test.PNG');
        expect(fetchWithAuth).toHaveBeenCalledTimes(1);
        expect(fetchWithAuth.mock.calls[0][0]).toBe('/api/manage/ai/tags?capability=name');
        fetchWithAuth.mockResolvedValueOnce(Response.json({ results: [{ fileId: 'another.png', stem: 'wrong' }] }));
        await expect(suggestFilename(file, undefined, prepare)).rejects.toThrow('INVALID_RESPONSE');
    });
    it('loads and serializes the automatic upload-tagging setting', () => {
        const config = {
            canStoreCredentials: true, defaults: { tagPrompt: 'default' }, promptOverrides: {}, providers: [], models: [],
            capabilities: { 'image.tags': { enabled: true, autoTagOnUpload: true, preferredTags: ['cat'] } },
        };
        const vm = { ...SysCogAI.methods, markSettingsSaved: vi.fn() };
        SysCogAI.methods.setConfig.call(vm, structuredClone(config));
        expect(vm.settings.capabilities['image.tags'].autoTagOnUpload).toBe(true);
        expect(SysCogAI.methods.payload.call(vm).capabilities['image.tags'].autoTagOnUpload).toBe(true);
        delete config.capabilities['image.tags'].autoTagOnUpload;
        SysCogAI.methods.setConfig.call(vm, structuredClone(config));
        expect(vm.settings.capabilities['image.tags'].autoTagOnUpload).toBe(false);
    });
    it('maps a non-JSON login response to an authentication error', async () => {
        fetchWithAuth.mockResolvedValue(new Response('login', { status: 401 }));
        await expect(apiJSON('/api/manage/ai/tags')).rejects.toMatchObject({ code: 'AUTH_REQUIRED', details: { status: 401 } });
    });

    it('preserves structured backend errors and rejects invalid JSON shapes', async () => {
        fetchWithAuth.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'AI_DISABLED', message: 'disabled' } }), { status: 503 }));
        await expect(apiJSON('/api/manage/ai/tags')).rejects.toMatchObject({ code: 'AI_DISABLED', details: { status: 503 } });
        fetchWithAuth.mockResolvedValueOnce(new Response('[]'));
        await expect(apiJSON('/api/manage/ai/tags')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
    });

    it('rejects unsupported, oversized or cancelled preview input before fetching', async () => {
        await expect(makeImagePreview({ name: 'a.svg', metadata: { FileType: 'image/svg+xml' } })).rejects.toThrow('UNSUPPORTED_IMAGE');
        await expect(makeImagePreview({ name: 'a.png', metadata: { FileType: 'image/png', FileSizeBytes: 21 * 1024 * 1024 } })).rejects.toThrow('IMAGE_TOO_LARGE');
        const controller = new AbortController();
        controller.abort();
        await expect(makeImagePreview({ name: 'a.png' }, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
        expect(fetchWithAuth).not.toHaveBeenCalled();
    });

    it('uses shared MIME completion while retaining AI-specific format limits', async () => {
        await expect(makeImagePreview({ name: 'a.svg', metadata: { FileType: 'application/octet-stream' } })).rejects.toThrow('UNSUPPORTED_IMAGE');
        await expect(makeImagePreview({ name: 'a.png', metadata: { FileType: 'application/pdf' } })).rejects.toThrow('UNSUPPORTED_IMAGE');
        await expect(makeImagePreview({ name: 'a.PNG', metadata: { FileType: 'application/octet-stream', FileSizeBytes: 21 * 1024 * 1024 } })).rejects.toThrow('IMAGE_TOO_LARGE');
        expect(fetchWithAuth).not.toHaveBeenCalled();
    });

    it('still fetches extensionless historical records when no MIME can be inferred', async () => {
        fetchWithAuth.mockResolvedValue(new Response('missing', { status: 404 }));
        await expect(makeImagePreview({ name: 'opaque-id' })).rejects.toMatchObject({ code: 'IMAGE_FETCH_FAILED' });
        expect(fetchWithAuth).toHaveBeenCalledWith('/file/opaque-id', { signal: undefined });
    });

    it('does not send failed previews and reports both failed and successful files', async () => {
        const onResult = vi.fn();
        fetchWithAuth.mockResolvedValue(new Response(JSON.stringify({ results: [{ fileId: 'good.png', tags: ['nature'], sourceIdentity: 'a'.repeat(64) }] })));
        const results = await generateTagSuggestions([{ name: 'bad.png' }, { name: 'good.png' }], {
            onResult,
            prepare: async file => {
                if (file.name === 'bad.png') throw new Error('UNSUPPORTED_IMAGE');
                return new Blob(['preview'], { type: 'image/jpeg' });
            },
        });
        expect(results[0]).toMatchObject({ fileId: 'bad.png', error: { code: 'UNSUPPORTED_IMAGE' } });
        expect(results[1]).toMatchObject({ fileId: 'good.png', tags: ['nature'] });
        const [url, options] = fetchWithAuth.mock.calls[0];
        expect(url).toBe('/api/manage/ai/tags');
        expect(JSON.parse(options.body.get('items'))).toEqual([{ fileId: 'good.png' }]);
        expect(options.body.get('image0').type).toBe('image/jpeg');
        expect(onResult).toHaveBeenCalledTimes(2);
    });

    it('rejects mismatched response file IDs instead of attaching another file’s tags', async () => {
        fetchWithAuth.mockResolvedValue(new Response(JSON.stringify({ results: [{ fileId: 'other.png', tags: ['wrong'], sourceIdentity: 'a'.repeat(64) }] })));
        const [result] = await generateTagSuggestions([{ name: 'requested.png' }], { prepare: async () => new Blob(['preview']) });
        expect(result).toMatchObject({ fileId: 'requested.png', error: { code: 'INVALID_RESPONSE' } });
        expect(result.tags).toBeUndefined();
    });

    it('applies suggestions in batches of 50 and retains per-file backend results', async () => {
        const items = Array.from({ length: 51 }, (_, index) => ({ fileId: `${index}.png`, tags: ['tag'], sourceIdentity: 'a'.repeat(64) }));
        fetchWithAuth.mockImplementation(async (url, options) => {
            const batch = JSON.parse(options.body).items;
            return new Response(JSON.stringify({ results: batch.map(item => ({ fileId: item.fileId, saved: true, tags: item.tags })) }));
        });
        const results = await applyTagSuggestions(items);
        expect(results).toHaveLength(51);
        expect(results.every(result => result.saved)).toBe(true);
        expect(fetchWithAuth.mock.calls.map(([, options]) => JSON.parse(options.body).items.length)).toEqual([50, 1]);
    });

    it('does not report a malformed apply response as a successful save', async () => {
        fetchWithAuth.mockResolvedValue(new Response(JSON.stringify({ results: [{ fileId: 'wrong.png', saved: true, tags: [] }] })));
        expect(await applyTagSuggestions([{ fileId: 'requested.png', tags: ['tag'] }])).toEqual([
            expect.objectContaining({ fileId: 'requested.png', saved: false, error: expect.objectContaining({ code: 'INVALID_RESPONSE' }) }),
        ]);
    });
});

import { ordinaryNameType, uploadPlan } from '@/utils/aiSettings';
import UploadSettingsDialog from '@/components/upload/UploadSettingsDialog.vue';
describe('AI settings and upload plans', () => {
    const config = () => ({
        enabled:true,defaultVisionModelId:'v1',
        models:['v1','v2'].map(id => ({ id, providerId:'p', vision:true })),
        providers:[{id:'p',enabled:true,credential:{configured:true}}],
        capabilities:{
            'image.name':{ enabled:true,modelId:'',combineTags:true },
            'image.tags':{ enabled:true,modelId:'',autoTagOnUpload:true }
        }
    });
    it('accepts ordinary preferences and safely reads legacy AI defaults', () => {
        expect(ordinaryNameType('ai', 'origin')).toBe('default');
        expect(ordinaryNameType('', 'ai')).toBe('default');
        expect(ordinaryNameType(null, 'index')).toBe('index');
        for (const rule of ['default','index','origin','short']) {
            expect(ordinaryNameType(rule, 'ai')).toBe(rule);
        }
    });
    it('keeps four web choices and describes enabled automation', () => {
        for (const enabled of [true,false]) {
            const userConfig = {aiAutoNameOnUpload:enabled, aiAutoTagOnUpload:enabled};
            const page = mountTemplate(UploadSettingsDialog, 'src/components/upload/UploadSettingsDialog.vue', {
                props: {modelValue:true}, globals: {$store:{getters:{userConfig}}}
            });
            try {
                expect(page.findAll('.naming-options .radio-card').map(el => el.getAttribute('label')))
                    .toEqual(['default','index','origin','short']);
                expect(page.find('.naming-note')?.textContent).toBe(enabled ? 'uploadSettings.autoBothNotice' : undefined);
            } finally { page.unmount(); }
        }
    });
    it('keeps a single save action and the same unsaved draft across all AI tabs', async () => {
        const draft = config();
        draft.capabilities['image.tags'].preferredTags = [];
        draft.capabilities['image.name'].fallbackNameType = 'short';
        Object.assign(draft, { execution: {}, defaults: { tagPrompt: 'default' }, promptOverrides: {} });
        const page = mountTemplate({
            ...SysCogAI, mounted() { this.setConfig(draft); this.loading = false; }
        }, 'src/components/config/SysCogAI.vue');
        try {
            await nextTick();
            const save = '[data-stub="FloatingSaveButton"]';
            expect(page.findAll(save)).toHaveLength(1);
            expect(page.vm.hasUnsavedChanges).toBe(false);
            expect(page.vm.naming.autoNameOnUpload).toBe(false);
            expect(page.vm.payload().capabilities['image.name'].fallbackNameType).toBe('short');
            expect(page.text()).not.toMatch(/aiUI\.(fallback|simulate)/);
            expect(page.vm.plan.kind).toBe('tagsOnly');
            page.vm.naming.autoNameOnUpload = true;
            expect(page.vm.plan).toMatchObject({ count: 1, kind: 'combined' });
            expect(page.vm.payload().capabilities['image.name'].autoNameOnUpload).toBe(true);
            page.vm.naming.maxLength = 32;
            for (const tab of [1, 2, 0]) {
                page.findAll('.ai-tabs button')[tab].click();
                await nextTick();
                expect(page.findAll('.ai-tabs button')[tab].getAttribute('aria-pressed')).toBe('true');
                expect(page.find(save).getAttribute('dirty')).toBe('true');
                expect(page.vm.naming.maxLength).toBe(32);
            }
            page.vm.trialBusy = true;
            await nextTick();
            page.find(save).click();
            expect(fetchWithAuth).not.toHaveBeenCalled();
        } finally { page.unmount(); }
    });
    it('accepts a dropped image without sending it, and clears it on invalid replacement', () => {
        const page = mountTemplate(AIImageTrial, 'src/components/config/AIImageTrial.vue', { props: { draft: config() } });
        try {
            const drop = file => page.find('.drop').dispatchEvent(Object.assign(new Event('drop'), { dataTransfer: { files: [file] } }));
            drop(new File(['thumb'], 'test.png', { type: 'image/png' }));
            expect(page.vm.file.name).toBe('test.png');
            drop(new File(['invalid'], 'other.txt', { type: 'text/plain' }));
            expect(page.vm.file).toBeNull();
            expect(page.vm.error).toBe('aiUI.badFile');
            expect(fetchWithAuth).not.toHaveBeenCalled();
        } finally { page.unmount(); }
    });
    it('predicts uploaded image behavior for both, tags, naming and disabled states',()=>{
        const c = config();
        expect(uploadPlan(c,true)).toMatchObject({count:1, kind:'combined',eligible:true});
        expect(uploadPlan(c,false)).toMatchObject({count:1,kind:'tagsOnly'});
        c.capabilities['image.tags'].autoTagOnUpload=false;
        expect(uploadPlan(c,true)).toMatchObject({count:1,kind:'nameOnly',eligible:false});
        expect(uploadPlan(c,false).count).toBe(0);
        c.enabled=false;
        expect(uploadPlan(c,true).count).toBe(0);
    });
    it('reflects automatic default naming independently of auto-tagging', () => {
        const c = config();
        const name = c.capabilities['image.name'];
        name.autoNameOnUpload = true;
        expect(uploadPlan(c, false)).toMatchObject({count:1,kind:'combined',reason:'jointHint'});
        name.combineTags = false;
        expect(uploadPlan(c, false)).toMatchObject({count:2,kind:'separate'});
        c.capabilities['image.tags'].autoTagOnUpload = false;
        expect(uploadPlan(c, false)).toMatchObject({count:1,kind:'nameOnly'});
        name.enabled = false;
        expect(uploadPlan(c, false).count).toBe(0);
    });
    it('honors overrides without silently replacing missing or disabled models',()=>{
        const c=config();
        c.capabilities['image.tags'].modelId='v2';
        expect(uploadPlan(c,true)).toMatchObject({count:2,reason:'different'});
        c.defaultVisionModelId='missing';
        expect(uploadPlan(c,true)).toMatchObject({count:1,canName:false,tagId:'v2'});
        c.providers[0].enabled=false;
        expect(uploadPlan(c,true)).toMatchObject({count:0,canTag:false});
    });
});
