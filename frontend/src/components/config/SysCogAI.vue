<template>
    <div class="ai-settings" v-loading="loading">
        <div v-if="settings" class="ai-shell">
            <header class="ai-heading">
                <h2>{{ $t('sysAI.title') }}</h2>
                <div class="controls">
                    <span class="unsaved" v-if="hasUnsavedChanges">{{ $t('aiUI.unsaved') }}</span>
                    <label>{{ $t('sysAI.enable') }} <el-switch v-model="settings.enabled" :disabled="locked" /></label>
                    <el-button type="primary" class="ai-save" :class="{dirty:hasUnsavedChanges}" :loading="saving" :disabled="locked" @click="save">{{ $t('aiUI.save') }}</el-button>
                </div>
            </header>
            <nav class="ai-tabs" :aria-label="$t('sysAI.title')">
                <button v-for="item in ['features','resources','advanced']" :key="item" :aria-pressed="tab===item" :disabled="locked" @click="tab=item">{{ $t('aiUI.'+item) }}</button>
            </nav>
            <div v-show="tab === 'features'">
                <div class="surface default-model">
                    <strong>{{ $t('aiUI.defaultModel') }}</strong>
                    <el-select v-model="settings.defaultVisionModelId" clearable :value-on-clear="''" :disabled="locked" :aria-label="$t('aiUI.defaultModel')" :placeholder="$t('aiUI.notSet')">
                        <el-option v-for="m in visionModels" :key="m.id" :label="modelLabel(m)" :value="m.id" :disabled="!isModelAvailable(m)" />
                    </el-select>
                    <el-button link type="primary" :disabled="locked" @click="tab='resources'">{{ $t(visionModels.length ? 'aiUI.manage' : 'aiUI.setup') }} →</el-button>
                </div>
                <div v-if="warning" class="ai-tip" :class="{warn:settings.enabled}" role="status">{{ warning }}</div>
                <div class="features">
                    <section v-for="key in ['name','tags']" :key="key" class="surface feature" :class="'feature-'+key">
                        <div class="cap">
                            <div class="group">
                                <span class="glyph"><el-icon><EditPen v-if="key==='name'" /><PriceTag v-else /></el-icon></span>
                                <h3>{{ $t('aiUI.'+key) }}</h3>
                            </div>
                            <el-switch v-model="settings.capabilities['image.'+key].enabled" :disabled="locked" :aria-label="$t('aiUI.'+key)" />
                        </div>
                        <button class="fold" :aria-expanded="open[key]" @click="open[key]=!open[key]">{{ summary(key) }}<el-icon><ArrowDown /></el-icon></button>
                        <div class="feature-body" :class="{expanded:open[key]}">
                            <p class="hint">{{ $t('aiUI.'+key+'Hint') }}</p>
                            <el-form :disabled="locked">
                                <label class="ai-field">{{ $t('aiUI.visionModel') }}
                                    <el-select v-model="settings.capabilities['image.'+key].modelId" :aria-label="$t('aiUI.visionModel')" :empty-values="[null,undefined]" :value-on-clear="''" :placeholder="$t('aiUI.inherit')">
                                        <el-option :label="$t('aiUI.inherit')" value="" />
                                        <el-option v-for="m in visionModels" :key="m.id" :label="modelLabel(m)" :value="m.id" :disabled="!isModelAvailable(m)" />
                                    </el-select>
                                </label>
                                <label class="ai-field">{{ $t(key==='name'?'sysAI.nameLanguage':'sysAI.language') }}
                                    <el-select v-model="settings.capabilities['image.'+key].language" :aria-label="$t(key==='name'?'sysAI.nameLanguage':'sysAI.language')">
                                        <el-option v-if="key==='name'" :label="$t('sysAI.autoLanguage')" value="auto" />
                                        <el-option label="中文" value="zh-CN" /><el-option label="English" value="en" />
                                    </el-select>
                                </label>
                                <template v-if="key==='name'">
                                    <label class="ai-field">{{ $t('sysAI.maxLength') }}<el-input-number v-model="naming.maxLength" :min="8" :max="80" /></label>
                                    <label class="ai-field">{{ $t('sysAI.fallback') }}
                                        <el-select v-model="naming.fallbackNameType" :aria-label="$t('sysAI.fallback')">
                                            <el-option v-for="type in ['default','index','origin','short']" :key="type" :value="type" :label="$t('uploadSettings.naming' + type[0].toUpperCase() + type.slice(1))" />
                                        </el-select>
                                    </label>
                                    <details><summary>{{ $t('aiUI.nameOptions') }}</summary>
                                        <label class="ai-field">{{ $t('sysAI.lowercase') }}<el-switch v-model="naming.lowercase" /></label>
                                        <label class="ai-field">{{ $t('aiUI.perTry') }}<el-input-number v-model="nameSeconds" :min="1" :max="20" /></label>
                                        <label class="ai-field">{{ $t('sysAI.attempts') }}<el-input-number v-model="naming.maxRetries" :min="1" :max="3" /></label>
                                        <div class="ai-label">{{ $t('sysAI.namePrompt') }}</div>
                                        <el-input v-model="naming.prompt" type="textarea" :rows="4" maxlength="2000" show-word-limit :placeholder="$t('sysAI.promptExample')" />
                                        <el-button link type="primary" @click="naming.prompt=''">{{ $t('aiUI.restore') }}</el-button>
                                    </details>
                                </template>
                                <template v-else>
                                    <label class="ai-field">{{ $t('aiUI.tagLimit') }}<el-input-number v-model="tagging.maxTags" :min="1" :max="10" /></label>
                                    <label class="ai-field">{{ $t('aiUI.auto') }}<el-switch v-model="tagging.autoTagOnUpload" :disabled="!tagging.enabled" /></label>
                                    <details><summary>{{ $t('aiUI.tagOptions') }}</summary>
                                        <div class="ai-label">{{ $t('sysAI.vocabulary') }}</div>
                                        <el-input v-model="vocabulary" type="textarea" :rows="2" :placeholder="$t('sysAI.vocabularyHint')" />
                                        <div class="ai-label">{{ $t('aiUI.tagPrompt') }}</div>
                                        <el-input v-model="prompt" type="textarea" :rows="6" maxlength="8000" show-word-limit />
                                        <p class="hint">{{ $t('sysAI.promptHint') }} <code v-pre>{language} {maxTags} {preferredTags}</code></p>
                                        <el-button link type="primary" @click="prompt=defaultPrompt">{{ $t('aiUI.restore') }}</el-button>
                                    </details>
                                </template>
                            </el-form>
                        </div>
                    </section>
                </div>
                <section class="surface plan">
                    <div class="cap"><h3>{{ $t('aiUI.plan') }}</h3><label>{{ $t('aiUI.joint') }} <el-switch v-model="naming.combineTags" :disabled="locked||!plan.eligible" /></label></div>
                    <label class="ai-field">{{ $t('aiUI.simulate') }}
                        <el-select v-model="simulate" :aria-label="$t('aiUI.simulate')">
                            <el-option :label="$t('aiUI.name')" value="ai" /><el-option :label="$t('aiUI.normal')" value="normal" />
                        </el-select>
                    </label>
                    <div class="outcome" :class="'calls-'+plan.count" role="status">
                        <span class="badge">{{ $t('aiUI.requests',{n:plan.count}) }}</span>
                        <div><strong>{{ $t('aiUI.'+plan.kind) }}</strong>
                            <p class="hint">{{ $t('aiUI.'+plan.reason) }} {{ plan.count ? $t(settings.imageInput.allowOriginalFallback && tagging.enabled && tagging.autoTagOnUpload ? 'aiUI.originalNotice' : 'aiUI.thumbNotice') : '' }}</p>
                        </div>
                    </div>
                </section>
            </div>
            <section v-show="tab==='resources'" class="resources">
                <div v-if="settings.providers.some(p => !p.enabled && settings.models.some(m => m.providerId === p.id && referenced(m.id)))" class="ai-tip warn">{{ $t('aiUI.unavailable') }}</div>
                <div class="resource-group">
                    <div class="group-header">
                        <h4><span class="resource-title-icon"><font-awesome-icon icon="server" /></span><span class="resource-title-text">{{ $t('sysAI.providers') }}</span><el-tag size="small" type="info">{{ settings.providers.length }}</el-tag></h4>
                        <el-button type="primary" size="small" :disabled="locked || settings.providers.length >= 8" @click="openProvider()"><font-awesome-icon icon="plus" />{{ $t('sysAI.addProvider') }}</el-button>
                    </div>
                    <div v-if="!settings.providers.length" class="empty-card">
                        <span class="empty-icon"><font-awesome-icon icon="server" /></span>
                        <span class="empty-title">{{ $t('sysAI.noProviders') }}</span>
                    </div>
                    <div v-else class="resource-cards">
                        <article v-for="provider in settings.providers" :key="provider.id" class="resource-card" :class="{ disabled: !provider.enabled }">
                            <div class="card-header">
                                <span class="card-title">{{ provider.name || provider.id }}</span>
                                <el-switch v-model="provider.enabled" size="small" :disabled="locked" :aria-label="$t('sysAI.enabled')" />
                            </div>
                            <div class="card-body">
                                <div class="card-info"><font-awesome-icon icon="link" /><span :title="provider.baseUrl">{{ provider.baseUrl }}</span></div>
                                <div class="card-info"><font-awesome-icon icon="shield-alt" /><span>{{ keyPreview(provider) }}</span></div>
                            </div>
                            <div class="card-actions">
                                <el-button type="primary" text size="small" :disabled="locked" @click="openProvider(provider)"><font-awesome-icon icon="edit" />{{ $t('sysAI.edit') }}</el-button>
                                <el-button type="danger" text size="small" :disabled="locked" @click="removeProvider(provider.id)"><font-awesome-icon icon="trash-alt" />{{ $t('sysAI.remove') }}</el-button>
                            </div>
                        </article>
                    </div>
                </div>
                <div class="resource-group">
                    <div class="group-header">
                        <h4><span class="resource-title-icon"><font-awesome-icon icon="robot" /></span><span class="resource-title-text">{{ $t('sysAI.models') }}</span><el-tag size="small" type="info">{{ settings.models.length }}</el-tag></h4>
                        <el-button type="primary" size="small" :disabled="locked || !settings.providers.length || settings.models.length >= 16" @click="openModel()"><font-awesome-icon icon="plus" />{{ $t('sysAI.addModel') }}</el-button>
                    </div>
                    <div v-if="!settings.models.length" class="empty-card">
                        <span class="empty-icon"><font-awesome-icon icon="robot" /></span>
                        <span class="empty-title">{{ $t('sysAI.noModels') }}</span>
                    </div>
                    <div v-else class="resource-cards">
                        <article v-for="model in settings.models" :key="model.id" class="resource-card" :class="{ disabled: !isModelAvailable(model) }">
                            <div class="card-header">
                                <span class="card-title">{{ model.model }}</span>
                                <div class="model-capabilities"><el-tag size="small" type="info">text</el-tag><el-tag v-if="model.vision" size="small">img</el-tag></div>
                            </div>
                            <div class="card-body"><div class="card-info"><font-awesome-icon icon="server" /><span>{{ providerName(model.providerId) }}</span></div>
                                <div class="card-info" v-if="model.vision">
                                    <el-tag v-if="model.id===settings.defaultVisionModelId" size="small">{{ $t('aiUI.defaultModel') }}</el-tag>
                                    <el-tag v-if="model.id===plan.nameId" size="small" type="info">{{ $t('aiUI.name') }}</el-tag>
                                    <el-tag v-if="model.id===plan.tagId" size="small" type="info">{{ $t('aiUI.tags') }}</el-tag>
                                    <el-button v-if="model.id!==settings.defaultVisionModelId" type="primary" link size="small" :disabled="locked||!isModelAvailable(model)" @click="settings.defaultVisionModelId=model.id">{{ $t('aiUI.setDefault') }}</el-button>
                                </div>
                            </div>
                            <div class="card-actions">
                                <el-button type="primary" text size="small" :title="$t('aiUI.textOnly')" :loading="testing === model.id" :disabled="locked || !isModelAvailable(model)" @click="testModel(model)"><font-awesome-icon v-if="testing !== model.id" icon="link" />{{ $t('sysAI.test') }}</el-button>
                                <el-button type="primary" text size="small" :disabled="locked" @click="openModel(model)"><font-awesome-icon icon="edit" />{{ $t('sysAI.edit') }}</el-button>
                                <el-button type="danger" text size="small" :disabled="locked" @click="removeModel(model.id)"><font-awesome-icon icon="trash-alt" />{{ $t('sysAI.remove') }}</el-button>
                            </div>
                        </article>
                    </div>
                </div>
                <AIImageTrial class="surface" :draft="editableSettings" :disabled="saving||!!testing" @busy="trialBusy=$event" />
            </section>
            <div v-show="tab==='advanced'" class="advanced">
                <el-form :disabled="locked">
                    <section class="surface">
                        <h3>{{ $t('aiUI.exec') }}</h3><p class="hint">{{ $t('aiUI.execHint') }}</p>
                        <label class="ai-field">{{ $t('aiUI.providerTimeout') }}<el-input-number v-model="providerSeconds" :min="1" :max="20" /></label>
                        <label class="ai-field">{{ $t('aiUI.deadline') }}<el-input-number v-model="deadlineSeconds" :min="5" :max="25" /></label>
                        <label class="ai-field">{{ $t('aiUI.perTry') }}<el-input-number v-model="nameSeconds" :min="1" :max="20" /></label>
                        <label class="ai-field">{{ $t('sysAI.attempts') }}<el-input-number v-model="naming.maxRetries" :min="1" :max="3" /></label>
                        <label class="ai-field">{{ $t('sysAI.batchSize') }}<el-input-number v-model="settings.execution.maxBatchSize" :min="1" :max="3" /></label>
                        <label class="ai-field">{{ $t('sysAI.concurrency') }}<el-input-number v-model="settings.execution.concurrency" :min="1" :max="2" /></label>
                    </section>
                    <section class="surface">
                        <h3>{{ $t('aiUI.input') }}</h3><p class="hint">{{ $t('aiUI.inputHint') }}</p>
                        <label class="ai-field">{{ $t('aiUI.edge') }}<el-input-number v-model="settings.imageInput.maxEdge" :min="256" :max="1024" :step="64" /></label>
                        <label class="ai-field">{{ $t('aiUI.quality') }}<el-input-number v-model="settings.imageInput.quality" :min="20" :max="90" :step="5" /></label>
                        <label class="ai-field">{{ $t('aiUI.original') }}<el-switch v-model="settings.imageInput.allowOriginalFallback" /></label>
                        <p class="hint">{{ $t('aiUI.originalHelp') }}</p>
                    </section>
                </el-form>
            </div>
            <p v-if="$store?.getters?.userConfig?.previewKV" class="ai-preview" role="status">{{ $t('sysAI.preview') }}</p>
        </div>
        <el-alert v-else-if="loadError" :title="loadError" type="error" :closable="false" />
        <el-dialog v-model="providerDialogVisible" :title="$t(editingProvider ? 'sysAI.editProvider' : 'sysAI.addProvider')" width="min(600px, 90vw)" class="ai-dialog" destroy-on-close @closed="providerDraft = null">
            <el-form v-if="providerDraft" ref="providerForm" :model="providerDraft" :rules="providerRules" label-position="top" class="editor-form">
                <el-form-item :label="$t('sysAI.name')" prop="name"><el-input v-model="providerDraft.name" maxlength="200" /></el-form-item>
                <el-form-item :label="$t('sysAI.protocol')"><el-input model-value="OpenAI compatible (chat)" disabled /></el-form-item>
                <el-form-item label="Base URL" prop="baseUrl"><el-input v-model="providerDraft.baseUrl" placeholder="https://example.com/v1" maxlength="500" /></el-form-item>
                <el-form-item prop="apiKey" class="api-key-field">
                    <template #label>API Key<el-tooltip :content="$t('sysAI.credentialHint')" placement="top"><font-awesome-icon icon="question-circle" class="help-icon" /></el-tooltip></template>
                    <el-input v-model="providerDraft.apiKey" type="password" show-password autocomplete="new-password" :placeholder="providerDraft.credential.configured ? $t('sysAI.keyUnchanged') : $t('sysAI.enterKey')" maxlength="2048" :disabled="!canStoreCredentials || providerDraft.clearApiKey" />
                </el-form-item>
                <el-form-item v-if="editingProvider && providerDraft.credential.configured" prop="clearApiKey">
                    <el-checkbox v-model="providerDraft.clearApiKey" :disabled="!canStoreCredentials">{{ $t('sysAI.clearKey') }}</el-checkbox>
                </el-form-item>
                <el-form-item :label="$t('sysAI.enabled')"><el-switch v-model="providerDraft.enabled" /></el-form-item>
            </el-form>
            <template #footer>
                <el-button @click="providerDialogVisible = false">{{ $t('sysAI.cancel') }}</el-button>
                <el-button type="primary" @click="confirmProvider">{{ $t(editingProvider ? 'sysAI.confirm' : 'sysAI.confirmAdd') }}</el-button>
            </template>
        </el-dialog>
        <el-dialog v-model="modelDialogVisible" :title="$t(editingModel ? 'sysAI.editModel' : 'sysAI.addModel')" width="min(600px, 90vw)" class="ai-dialog" destroy-on-close @closed="modelDraft = null">
            <el-form v-if="modelDraft" ref="modelForm" :model="modelDraft" :rules="modelRules" label-position="top" class="editor-form">
                <el-form-item :label="$t('sysAI.provider')" prop="providerId"><el-select v-model="modelDraft.providerId"><el-option v-for="p in settings.providers" :key="p.id" :label="p.name || p.id" :value="p.id" /></el-select></el-form-item>
                <el-form-item :label="$t('sysAI.modelName')" prop="model"><el-input v-model="modelDraft.model" maxlength="200" /></el-form-item>
                <el-form-item :label="$t('sysAI.vision')"><el-switch v-model="modelDraft.vision" /></el-form-item>
                <el-form-item>
                    <template #label>{{ $t('sysAI.jsonMode') }}<el-tooltip placement="top"><template #content><ul class="tooltip-help-list"><li v-for="point in $t('sysAI.jsonModeHint').split('\n')" :key="point">{{ point }}</li></ul></template><font-awesome-icon icon="question-circle" class="help-icon" /></el-tooltip></template>
                    <el-select v-model="modelDraft.structuredOutput"><el-option :label="$t('sysAI.promptOnly')" value="none" /><el-option :label="$t('sysAI.nativeJsonObject')" value="json" /></el-select>
                </el-form-item>
                <el-form-item :label="$t('sysAI.outputTokens')"><el-input-number v-model="modelDraft.maxOutputTokens" :min="64" :max="2048" /></el-form-item>
            </el-form>
            <template #footer>
                <el-button @click="modelDialogVisible = false">{{ $t('sysAI.cancel') }}</el-button>
                <el-button type="primary" @click="confirmModel">{{ $t(editingModel ? 'sysAI.confirm' : 'sysAI.confirmAdd') }}</el-button>
            </template>
        </el-dialog>
    </div>
</template>

<script>
import AIImageTrial from './AIImageTrial.vue';
import { uploadPlan } from '@/utils/aiSettings';
import { apiJSON, aiErrorText } from '@/utils/aiTags';
import unsavedSettings from '@/mixins/unsavedSettings';
const PROMPT_ID = 'builtin.image-tags.v1';
const newId = prefix => prefix + (globalThis.crypto?.randomUUID?.().replace(/-/g, '') || Date.now().toString(36) + Math.random().toString(36).slice(2));
export default {
    mixins: [unsavedSettings],
    name: 'SysCogAI', components: { AIImageTrial },
    data() { return {
        tab: 'features', simulate: 'ai', trialBusy: false, open: { name: false, tags: false },
        settings: null, loading: true, saving: false, testing: '', loadError: '', prompt: '', defaultPrompt: '', vocabulary: '', canStoreCredentials: false, providerDialogVisible: false, modelDialogVisible: false, providerDraft: null, modelDraft: null, editingProvider: false, editingModel: false }; },
    computed: {
        locked() { return this.saving || !!this.testing || this.trialBusy; },
        plan() { return uploadPlan(this.settings, this.simulate === 'ai'); },
        warning() {
            if (!this.visionModels.length) return this.$t('aiUI.firstUse');
            if (this.settings.defaultVisionModelId && !this.availableVisionModels.some(m => m.id === this.settings.defaultVisionModelId)) return this.$t('aiUI.unavailable');
            if ((this.naming.enabled && !this.plan.canName) || (this.tagging.enabled && !this.plan.canTag)) return this.$t('aiUI.selectFirst');
            return this.settings.enabled ? '' : this.$t('aiUI.paused');
        },
        nameSeconds: {
            get() { return this.naming.timeout / 1000; },
            set(v) { this.naming.timeout = Math.round((v || 10) * 1000); }
        },
        providerSeconds: {
            get() { return this.settings.execution.providerTimeoutMs / 1000; },
            set(v) { this.settings.execution.providerTimeoutMs = Math.round((v || 20) * 1000); }
        },
        deadlineSeconds: {
            get() { return this.settings.execution.requestDeadlineMs / 1000; },
            set(v) { this.settings.execution.requestDeadlineMs = Math.round((v || 25) * 1000); }
        },
        editableSettings() { return this.settings ? this.payload() : null; },
        naming() { return this.settings.capabilities['image.name']; },
        tagging() { return this.settings.capabilities['image.tags']; },
        visionModels() { return this.settings?.models.filter(model => model.vision) || []; },
        availableVisionModels() { return this.visionModels.filter(model => this.isModelAvailable(model)); },
        providerRules() {
            return {
                name: [this.requiredRule(this.$t('sysAI.name'))],
                baseUrl: [this.requiredRule('Base URL'), {
                    validator: (_rule, value, callback) => {
                        try {
                            const url = new URL(value);
                            if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error();
                            callback();
                        } catch { callback(new Error(this.$t('sysAI.invalidURL'))); }
                    }, trigger: 'blur'
                }],
                apiKey: [{ validator: (_rule, value, callback) => {
                    if (!this.canStoreCredentials) return callback(new Error(this.$t('sysAI.credentialHint')));
                    const old = this.settings.providers.find(p => p.id === this.providerDraft.id);
                    const changed = old && this.providerDraft.baseUrl.trim() !== old.baseUrl;
                    if ((changed || !this.providerDraft?.credential.configured) && !this.providerDraft?.clearApiKey && !value?.trim()) return callback(new Error(this.$t('sysAI.enterKey')));
                    callback();
                }, trigger: 'blur' }]
            };
        },
        modelRules() {
            return { providerId: [this.requiredRule(this.$t('sysAI.provider'))], model: [this.requiredRule(this.$t('sysAI.modelName'))] };
        }
    },
    async mounted() {
        try { this.setConfig(await apiJSON('/api/manage/sysConfig/ai')); }
        catch (error) { this.loadError = this.errorText(error); }
        finally { this.loading = false; }
    },
    methods: {
        errorText(error) { return aiErrorText(error, this.$t, this.$te); },
        setConfig(config) {
            this.canStoreCredentials = config.canStoreCredentials;
            this.defaultPrompt = config.defaults.tagPrompt;
            this.prompt = config.promptOverrides[PROMPT_ID]?.template || this.defaultPrompt;
            this.vocabulary = config.capabilities['image.tags'].preferredTags.join(', ');
            config.capabilities['image.tags'].autoTagOnUpload = config.capabilities['image.tags'].autoTagOnUpload === true;
            config.capabilities['image.name'] = {
                enabled: false, modelId: '', prompt: '', timeout: 10000, maxRetries: 2, fallbackNameType: 'default',
                language: 'auto', maxLength: 48, lowercase: true, combineTags: true, ...config.capabilities['image.name']
            };
            config.defaultVisionModelId ??= '';
            config.imageInput ??= { maxEdge: 512, quality: 40, allowOriginalFallback: false };
            this.settings = config;
            this.markSettingsSaved();
        },
        payload() {
            const config = JSON.parse(JSON.stringify(this.settings));
            config.promptOverrides = !this.prompt.trim() || this.prompt === this.defaultPrompt ? {} : { [PROMPT_ID]: { template: this.prompt } };
            config.capabilities['image.tags'].preferredTags = this.vocabulary.split(/[,，\n]/).map(tag => tag.trim()).filter(Boolean);
            return config;
        },
        requiredRule(field) { return { required: true, whitespace: true, message: this.$t('sysAI.required', { field }), trigger: 'blur' }; },
        providerName(id) { return this.settings.providers.find(provider => provider.id === id)?.name || id; },
        isModelAvailable(model) { return this.settings?.providers.some(provider => provider.id === model.providerId && provider.enabled) || false; },
        modelLabel(m) { return m.model + ' · ' + this.providerName(m.providerId); },
        summary(key) {
            const feature = this.settings.capabilities['image.' + key];
            if (!feature.enabled) return this.$t('aiUI.disabled');
            const model = this.visionModels.find(m => m.id === (feature.modelId || this.settings.defaultVisionModelId));
            if (!model || !this.isModelAvailable(model)) return this.$t('aiUI.notSet');
            const language = feature.language === 'auto' ? this.$t('sysAI.autoLanguage') : feature.language === 'en' ? 'English' : '中文';
            return [model.model, language, key === 'name' ? this.$t('aiUI.chars', {n:feature.maxLength}) :
                this.$t('aiUI.tagSummary', {n:feature.maxTags}) + ' · ' + this.$t(feature.autoTagOnUpload ? 'aiUI.auto' : 'aiUI.manual')].join(' · ');
        },
        referenced(id) { return [this.settings.defaultVisionModelId, this.naming.modelId, this.tagging.modelId].includes(id); },
        keyPreview(provider) {
            if (provider.clearApiKey) return this.$t('sysAI.keyNotConfigured');
            const key = provider.apiKey?.trim();
            if (key) return key.length > 6 ? `${key.slice(0, 2)}******${key.slice(-4)}` : '******';
            return provider.credential.maskedKey || (provider.credential.configured ? '******' : this.$t('sysAI.keyNotConfigured'));
        },
        openProvider(provider) {
            if (this.saving || this.testing || (!provider && this.settings.providers.length >= 8)) return;
            this.editingProvider = !!provider;
            this.providerDraft = provider ? JSON.parse(JSON.stringify(provider)) : { id: newId('provider_'), name: '', protocol: 'openai-compatible', baseUrl: '', enabled: true, credential: { source: 'stored', configured: false } };
            this.providerDraft.credential = { source: 'stored', configured: this.providerDraft.credential?.source === 'stored' && !!this.providerDraft.credential.configured, maskedKey: this.providerDraft.credential?.maskedKey || '' };
            this.providerDialogVisible = true;
        },
        async confirmProvider() {
            if (!await this.$refs.providerForm.validate().catch(() => false)) return;
            const provider = JSON.parse(JSON.stringify(this.providerDraft));
            provider.name = provider.name.trim();
            provider.baseUrl = provider.baseUrl.trim();
            const index = this.settings.providers.findIndex(item => item.id === provider.id);
            if (index < 0) this.settings.providers.push(provider); else this.settings.providers.splice(index, 1, provider);
            this.providerDialogVisible = false;
        },
        removeProvider(id) {
            if (this.settings.models.some(model => model.providerId === id)) { this.$message.warning(this.$t('sysAI.providerInUse')); return; }
            this.settings.providers = this.settings.providers.filter(provider => provider.id !== id);
        },
        openModel(model) {
            if (this.saving || this.testing || !this.settings.providers.length || (!model && this.settings.models.length >= 16)) return;
            this.editingModel = !!model;
            this.modelDraft = model ? JSON.parse(JSON.stringify(model)) : { id: newId('model_'), providerId: this.settings.providers[0].id, model: '', vision: true, structuredOutput: 'none', maxOutputTokens: 256 };
            this.modelDialogVisible = true;
        },
        async confirmModel() {
            if (!await this.$refs.modelForm.validate().catch(() => false)) return;
            const model = JSON.parse(JSON.stringify(this.modelDraft));
            model.model = model.model.trim();
            if (!model.vision && this.referenced(model.id)) return this.$message.warning(this.$t('aiUI.inUse'));
            const index = this.settings.models.findIndex(item => item.id === model.id);
            if (index < 0) this.settings.models.push(model); else this.settings.models.splice(index, 1, model);
            this.modelDialogVisible = false;
        },
        removeModel(id) {
            if (this.referenced(id)) return this.$message.warning(this.$t('aiUI.inUse'));
            this.settings.models = this.settings.models.filter(model => model.id !== id);
        },
        async save() {
            if (this.locked) return;
            if (this.settings.enabled && ((this.naming.enabled && !this.plan.canName) || (this.tagging.enabled && !this.plan.canTag))) {
                this.tab = 'features';
                return this.$message.warning(this.$t('aiUI.selectFirst'));
            }
            this.saving = true;
            try {
                this.setConfig(await apiJSON('/api/manage/sysConfig/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.payload()) }));
                await this.$store.dispatch('fetchUserConfig');
                this.$message.success(this.$t('sysAI.saved'));
            } catch (error) { this.$message.error(this.errorText(error)); }
            finally { this.saving = false; }
        },
        async testModel(model) {
            if (this.saving || this.testing || !this.isModelAvailable(model)) return;
            this.testing = model.id;
            try {
                const result = await apiJSON('/api/manage/ai/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config: this.payload(), modelId: model.id }) });
                this.$message.success(this.$t('sysAI.testSuccess', { ms: result.elapsedMs }));
            } catch (error) { this.$message.error(this.errorText(error)); }
            finally { this.testing = ''; }
        }
    }
};
</script>

<style scoped>
.ai-settings.main-container { margin-top:8px; }
.ai-heading { position:sticky; top:72px; z-index:12; border-radius:12px; padding:7px 0; background:var(--admin-container-bg-color); backdrop-filter:blur(18px); }
.ai-preview { text-align:center; font-size:12px; color:var(--el-text-color-secondary); margin:20px 0 0; }
.resources .ai-tip { margin:0 0 14px; }
.ai-settings { min-height:500px; color:var(--el-text-color-primary); text-align:left; }
.ai-shell { margin:auto; max-width:1040px; padding-bottom:20px; font-size:14px; line-height:1.55; }
.ai-shell * { box-sizing:border-box; }
.ai-shell h2,.ai-shell h3 { margin:0; font-size:17px; font-weight:600; }
.ai-shell h2 { font-size:24px; }
.ai-heading,.controls,.cap,.group,.ai-field,.default-model,.plan label,.controls label,.outcome,.ai-tabs { display:flex; align-items:center; gap:12px; }
.ai-heading,.cap,.ai-field { justify-content:space-between; }
.controls label,.plan .cap label {gap:9px;}
.unsaved { color:var(--el-color-primary); font-size:12px; }
.ai-save { position:relative; margin:0; border-radius:9px; }
.ai-save.dirty:after { content:''; position:absolute; top:-4px; right:-4px; background:#ffac35; width:8px; height:8px; border-radius:50%; border:2px solid var(--el-bg-color); }
.ai-tabs { gap:28px; margin:12px 0 16px; border-bottom:1px solid var(--el-border-color); }
.ai-tabs button,.fold { font:inherit; cursor:pointer; background:none; padding:9px 2px; color:var(--el-text-color-regular); border:none; border-bottom:3px solid transparent; }
.ai-tabs button[aria-pressed=true] { color:var(--el-color-primary); font-weight:600; border-color:currentColor; }
.ai-tabs button:disabled { cursor:wait; }
.surface { background:var(--glass-bg,var(--el-bg-color)); border:1px solid var(--glass-border,var(--el-border-color)); border-radius:15px; padding:17px 21px; backdrop-filter:blur(18px) saturate(1.3); box-shadow:var(--glass-shadow); min-width:0; }
.default-model .el-select { width:245px; }
.default-model .el-button { margin-left:auto; }
.features { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; margin:16px 0; align-items:start; }
.glyph { display:grid; place-items:center; color:var(--el-color-primary); background:var(--el-color-primary-light-9); width:34px; height:34px; border-radius:10px; font-size:19px; }
.feature-tags .glyph { color:#109e8d; background:#0ca69418; }
.ai-tip { font-size:13px; color:var(--el-text-color-regular); margin:12px 0 0; padding:10px 14px; background:var(--el-fill-color); border-radius:10px; }
.ai-tip.warn { background:var(--el-color-warning-light-9); color:var(--el-color-warning-dark-2); }
.cap { flex-wrap:wrap; gap:6px; }
.hint { color:var(--el-text-color-regular); font-size:13px; margin:7px 0; line-height:1.6; overflow-wrap:anywhere; }
.ai-field { min-height:45px; gap:10px; }
.ai-field .el-select,.ai-field .el-input-number { width:55%; flex-shrink:0; }
.ai-field .el-input-number { max-width:178px; }
.ai-label { margin:12px 0 6px; }
.feature details { margin-top:9px; padding-top:12px; border-top:1px solid var(--el-border-color-lighter); }
.feature summary { cursor:pointer; list-style:none; color:var(--el-color-primary); font-weight:500; }
.feature summary::-webkit-details-marker {display:none;}
.feature summary:after { content:'›'; float:right; transform:rotate(90deg); font-size:21px; line-height:20px; }
.feature details[open] summary:after {transform:rotate(-90deg);}
.feature details .el-button { margin-top:10px; }
.fold { display:none; }
.plan .ai-field { margin:6px 0; }
.plan .el-select {max-width:185px;}
.outcome { padding:13px 15px; border-radius:11px; background:#11988212; gap:15px; }
.outcome .hint { margin:3px 0 0; }
.badge { background:#11988222; color:#087868; padding:5px 9px; border-radius:7px; white-space:nowrap; font-weight:600; }
.calls-0 { background:var(--el-fill-color-light); }
.calls-0 .badge { background:var(--el-fill-color-darker); color:var(--el-text-color-regular); }
.calls-2 {background:var(--el-color-warning-light-9);}
.calls-2 .badge {background:var(--el-color-warning-light-8);color:var(--el-color-warning-dark-2);}
html.dark .calls-1 .badge {color:#61dcc6;}
.advanced .surface+.surface {margin-top:16px;}
.advanced .ai-field { border-top:1px solid var(--el-border-color-lighter); padding:8px 0; }
.advanced .ai-field:last-of-type {padding-bottom:0;}
.resources .card-actions { flex-wrap:wrap; }
.resources .card-info {flex-wrap:wrap;}
.resources .card-info .el-tag {max-width:100%;}
@media(max-width:1060px){.features{grid-template-columns:minmax(0,1fr);}.ai-field .el-select{max-width:340px;}}
@media(max-width:768px){
    .ai-settings.main-container { margin-top:0; padding:5px 0 24px; margin-right:12px; margin-left:64px; }
    .surface { padding:13px; border-radius:13px; }
    .ai-shell h2 {font-size:19px;}
    .ai-shell h3 {font-size:15px;}
    .controls,.ai-heading,.controls label,.group {gap:7px;}
    .ai-heading {flex-wrap:wrap;}
    .controls label {font-size:13px;}
    .ai-save {padding:0 11px;}
    .unsaved {display:none;}
    .ai-tabs {gap:6px;justify-content:space-between;margin:9px 0 12px;font-size:13px;flex-wrap:wrap;}
    .default-model {display:grid;grid-template-columns:1fr auto;gap:10px;}
    .default-model .el-select {width:100%;grid-row:2;grid-column:1/-1;}
    .default-model .el-button {font-size:13px;}
    .features {gap:11px;margin:11px 0;}
    .glyph {height:29px;width:29px;font-size:17px;}
    .fold { display:flex; align-items:center; text-align:left; width:100%; gap:6px; font-size:12px; justify-content:space-between; padding:7px 0 0; border:none; overflow-wrap:anywhere; }
    .fold .el-icon {color:var(--el-color-primary); flex-shrink:0;}
    .fold[aria-expanded=true] .el-icon { transform:rotate(180deg); }
    .feature-body:not(.expanded) {display:none;}
    .ai-field,.plan .cap label { font-size:13px; }
    .ai-field .el-input-number {min-width:117px;}
    .outcome {flex-direction:column;align-items:flex-start;gap:6px;padding:11px;font-size:13px;}
    .hint,.badge {font-size:12px;}
    .plan .cap {gap:7px;}
    .plan .cap label {font-size:12px;gap:6px;}
}
@media(max-width:375px){.ai-settings.main-container{ margin-left:61px; margin-right:7px; }.surface{padding:10px;}.ai-tabs{font-size:12px;}.ai-field{flex-wrap:wrap;gap:4px;padding:4px 0;}.ai-field .el-input-number{min-width:110px;}}

.help-icon { margin-left:5px; cursor:pointer; }
.empty-card {
    display: flex; flex-direction: column; align-items: center; gap: 16px;
    padding: 32px 24px; margin-bottom: 20px; border-radius: 16px;
    background: var(--glass-bg); border: 1px solid var(--glass-border); box-shadow: var(--glass-shadow);
}
.empty-icon {
    display: grid; place-items: center; width: 52px; height: 52px; border-radius: 16px;
    background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-size: 22px;
}
.empty-title { color: var(--el-text-color-secondary); font-size: 14px; }
.empty-card .el-button { gap: 8px; }
.empty-card :deep(.el-button > span) { display: inline-flex; align-items: center; gap: 8px; }
.resource-group { margin-bottom: 20px; border: 1px solid var(--glass-border); border-radius: 16px; overflow: hidden; background: var(--glass-bg); box-shadow: var(--glass-shadow); text-align: left; }
.group-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; background: var(--glass-header-bg); border-bottom: 1px solid var(--glass-header-border); }
.group-header h4 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 15px; line-height: 20px; }
.resource-title-icon { display: grid; place-items: center; width: 20px; height: 20px; flex-shrink: 0; color: var(--el-color-primary); line-height: 1; }
.resource-title-icon > svg { display: block; width: 16px; height: 16px; }
.resource-title-text { display: inline-flex; align-items: center; min-height: 20px; }
.resource-group .empty-card { margin: 0; border: 0; box-shadow: none; border-radius: 0; background: transparent; }
.resource-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); gap: 16px; padding: 20px; }
.resource-card { display: flex; flex-direction: column; border: 1px solid var(--glass-border); border-radius: 10px; background: var(--glass-bg); overflow: hidden; min-width: 0; box-shadow: var(--glass-shadow); }
.resource-group,
.resource-card {
    backdrop-filter: blur(20px) saturate(1.4);
    -webkit-backdrop-filter: blur(20px) saturate(1.4);
}
.resource-card.disabled { opacity: .65; }
.card-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 14px 16px; background: var(--glass-header-bg); border-bottom: 1px solid var(--glass-header-border); }
.card-title { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; min-width: 0; }
.card-header .el-tag { flex-shrink: 0; }
.model-capabilities { display: flex; gap: 6px; flex-shrink: 0; }
.card-body { display: grid; gap: 10px; padding: 16px; flex: 1; }
.card-info { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--el-text-color-secondary); min-width: 0; }
.card-info svg { flex-shrink: 0; }
.card-info span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.card-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px; padding: 8px 12px; border-top: 1px solid var(--glass-border); }
.card-actions .el-button + .el-button { margin-left: 0; }
.ai-settings :deep(.el-button > span) { display: inline-flex; align-items: center; gap: 6px; }
.editor-form { text-align: left; }
.editor-form :deep(.el-form-item__label) { display: flex; align-items: center; gap: 5px; }
.editor-form :deep(.el-input), .editor-form :deep(.el-select) { width: 100%; }
.editor-form :deep(.el-checkbox) { display: flex; width: 100%; }
.api-key-field :deep(.el-form-item__error) { position: static; width: 100%; line-height: 1.5; }
@media (max-width: 480px) {
    .group-header { padding: 14px 12px; flex-wrap: wrap; }
    .resource-cards { padding: 12px; }
}
@media (max-width: 768px) {
    .resources .group-header { flex-wrap:wrap; }
}
</style>
