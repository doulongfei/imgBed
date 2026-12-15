<template>
    <div class="ai-settings" v-loading="loading">
        <div v-if="settings" class="ai-shell">
            <h3 class="first-title">{{ $t('sysAI.title') }}</h3>
            <nav class="ai-tabs" :aria-label="$t('sysAI.title')">
                <button v-for="item in ['features','resources','advanced']" :key="item" :aria-pressed="tab===item" :disabled="locked" @click="tab=item">{{ $t('aiUI.'+item) }}</button>
            </nav>
            <div v-show="tab==='features'" class="settings-grid">
                <section class="surface basic wide">
                    <h4 class="second-title">{{ $t('aiUI.basic') }}</h4>
                    <el-form label-position="top" class="basic-fields" :disabled="locked" @submit.prevent>
                        <el-form-item :label="$t('sysAI.enable')">
                            <el-switch v-model="settings.enabled" />
                        </el-form-item>
                        <el-form-item class="default-model" :label="$t('aiUI.defaultModel')">
                            <el-button class="manage-models" link type="primary" @click="tab='resources'">{{ $t(visionModels.length ? 'aiUI.manage' : 'aiUI.setup') }} →</el-button>
                            <el-select v-model="settings.defaultVisionModelId" clearable :value-on-clear="''" :aria-label="$t('aiUI.defaultModel')" :placeholder="$t('aiUI.notSet')">
                                <el-option v-for="m in visionModels" :key="m.id" :label="modelLabel(m)" :value="m.id" :disabled="!isModelAvailable(m)" />
                            </el-select>
                        </el-form-item>
                        <p v-if="warning" class="ai-tip" :class="{warn:settings.enabled}" role="status">{{ warning }}</p>
                    </el-form>
                </section>
                <section v-for="key in ['name','tags']" :key="key" class="surface feature" :class="'feature-'+key">
                    <div class="second-title cap">
                        <h4>{{ $t('aiUI.'+key) }}</h4>
                        <el-switch v-model="settings.capabilities['image.'+key].enabled" :disabled="locked" :aria-label="$t('aiUI.'+key)" />
                    </div>
                    <button class="fold" :aria-expanded="open[key]" :aria-controls="'details-'+key" @click="open[key]=!open[key]">
                        {{ summary(key) }}<el-icon><ArrowDown /></el-icon>
                    </button>
                    <div class="feature-body" :class="{expanded:open[key]}" :id="'details-'+key">
                        <p class="hint">{{ $t('aiUI.'+key+'Hint') }}</p>
                        <el-form label-position="top" class="field-grid" :disabled="locked" @submit.prevent>
                            <el-form-item :label="$t('aiUI.visionModel')">
                                <el-select v-model="settings.capabilities['image.'+key].modelId" :aria-label="$t('aiUI.visionModel')" :empty-values="[null,undefined]" :value-on-clear="''" :placeholder="$t('aiUI.inherit')">
                                    <el-option :label="$t('aiUI.inherit')" value="" />
                                    <el-option v-for="m in visionModels" :key="m.id" :label="modelLabel(m)" :value="m.id" :disabled="!isModelAvailable(m)" />
                                </el-select>
                            </el-form-item>
                            <el-form-item :label="$t(key==='name'?'sysAI.nameLanguage':'sysAI.language')">
                                <el-select v-model="settings.capabilities['image.'+key].language" :aria-label="$t(key==='name'?'sysAI.nameLanguage':'sysAI.language')">
                                    <el-option v-if="key==='name'" :label="$t('sysAI.autoLanguage')" value="auto" />
                                    <el-option label="中文" value="zh-CN" /><el-option label="English" value="en" />
                                </el-select>
                            </el-form-item>
                            <template v-if="key==='name'">
                                <el-form-item :label="$t('sysAI.maxLength')"><el-input-number v-model="naming.maxLength" :min="8" :max="80" /></el-form-item>
                                <el-form-item :label="$t('sysAI.fallback')">
                                    <el-select v-model="naming.fallbackNameType" :aria-label="$t('sysAI.fallback')">
                                        <el-option v-for="type in ['default','index','origin','short']" :key="type" :value="type" :label="$t('uploadSettings.naming' + type[0].toUpperCase() + type.slice(1))" />
                                    </el-select>
                                </el-form-item>
                                <el-form-item :label="$t('aiUI.autoName')">
                                    <el-switch v-model="naming.autoNameOnUpload" :aria-label="$t('aiUI.autoName')" :disabled="!naming.enabled" />
                                </el-form-item>
                                <details class="wide"><summary>{{ $t('aiUI.nameOptions') }}</summary>
                                    <el-form-item :label="$t('sysAI.lowercase')"><el-switch v-model="naming.lowercase" /></el-form-item>
                                    <el-form-item :label="$t('aiUI.perTry')"><el-input-number v-model="nameSeconds" :min="1" :max="20" /></el-form-item>
                                    <el-form-item :label="$t('sysAI.attempts')"><el-input-number v-model="naming.maxRetries" :min="1" :max="3" /></el-form-item>
                                    <el-form-item class="prompt" :label="$t('sysAI.namePrompt')"><el-input v-model="naming.prompt" type="textarea" :rows="4" maxlength="2000" show-word-limit :placeholder="$t('sysAI.promptExample')" /></el-form-item>
                                    <el-button link type="primary" @click="naming.prompt=''">{{ $t('aiUI.restore') }}</el-button>
                                </details>
                            </template>
                            <template v-else>
                                <el-form-item :label="$t('aiUI.tagLimit')"><el-input-number v-model="tagging.maxTags" :min="1" :max="10" /></el-form-item>
                                <el-form-item :label="$t('aiUI.auto')"><el-switch v-model="tagging.autoTagOnUpload" :aria-label="$t('aiUI.auto')" :disabled="!tagging.enabled" /></el-form-item>
                                <details class="wide"><summary>{{ $t('aiUI.tagOptions') }}</summary>
                                    <el-form-item class="prompt" :label="$t('sysAI.vocabulary')"><el-input v-model="vocabulary" type="textarea" :rows="2" :placeholder="$t('sysAI.vocabularyHint')" /></el-form-item>
                                    <el-form-item class="prompt" :label="$t('aiUI.tagPrompt')"><el-input v-model="prompt" type="textarea" :rows="6" maxlength="8000" show-word-limit /></el-form-item>
                                    <p class="hint">{{ $t('sysAI.promptHint') }} <code v-pre>{language} {maxTags} {preferredTags}</code></p>
                                    <el-button link type="primary" @click="prompt=defaultPrompt">{{ $t('aiUI.restore') }}</el-button>
                                </details>
                            </template>
                        </el-form>
                    </div>
                </section>
                <section class="surface plan wide">
                    <h4 class="second-title">{{ $t('aiUI.plan') }}</h4>
                    <div class="plan-fields">
                        <el-form label-position="top" class="basic-fields" @submit.prevent>
                            <el-form-item :label="$t('aiUI.joint')">
                                <el-switch v-model="naming.combineTags" :disabled="locked || !plan.eligible" />
                            </el-form-item>
                            <el-form-item :label="$t('aiUI.simulate')">
                                <el-select v-model="simulate">
                                    <el-option :label="$t('aiUI.normal')" value="normal" />
                                    <el-option :label="$t('aiUI.name')" value="ai" />
                                </el-select>
                            </el-form-item>
                        </el-form>
                        <div class="outcome" :class="'calls-'+plan.count" role="status">
                            <span class="badge">{{ $t('aiUI.requests',{n:plan.count}) }}</span>
                            <div><strong>{{ $t('aiUI.'+plan.kind) }}</strong>
                                <p class="hint">{{ $t('aiUI.'+plan.reason) }} {{ plan.count && plan.kind !== 'combined' ? $t(settings.imageInput.allowOriginalFallback && tagging.enabled && tagging.autoTagOnUpload ? 'aiUI.originalNotice' : 'aiUI.thumbNotice') : '' }}</p>
                            </div>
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
                                <el-dropdown trigger="click" :disabled="locked || !provider.enabled || !providerModels(provider.id).length" @command="testModel">
                                    <el-button type="primary" text size="small" :disabled="locked || !provider.enabled || !providerModels(provider.id).length"
                                        :title="$t(providerModels(provider.id).length ? 'aiUI.textOnly' : 'aiUI.needModel')">
                                        <font-awesome-icon icon="link" />{{ $t('sysAI.test') }}<el-icon><ArrowDown /></el-icon>
                                    </el-button>
                                    <template #dropdown>
                                        <el-dropdown-menu>
                                            <el-dropdown-item v-for="model in providerModels(provider.id)" :key="model.id" :command="model">{{ model.model }}</el-dropdown-item>
                                        </el-dropdown-menu>
                                    </template>
                                </el-dropdown>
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
            <div v-show="tab==='advanced'" class="advanced settings-grid">
                <section class="surface">
                    <h4 class="second-title">{{ $t('aiUI.exec') }}</h4>
                    <p class="hint">{{ $t('aiUI.execHint') }}</p>
                    <el-form label-position="top" class="field-grid" :disabled="locked" @submit.prevent>
                        <el-form-item :label="$t('aiUI.providerTimeout')"><el-input-number v-model="providerSeconds" :min="1" :max="20" /></el-form-item>
                        <el-form-item :label="$t('aiUI.deadline')"><el-input-number v-model="deadlineSeconds" :min="5" :max="25" /></el-form-item>
                        <el-form-item :label="$t('aiUI.perTry')"><el-input-number v-model="nameSeconds" :min="1" :max="20" /></el-form-item>
                        <el-form-item :label="$t('sysAI.attempts')"><el-input-number v-model="naming.maxRetries" :min="1" :max="3" /></el-form-item>
                    </el-form>
                </section>
                <section class="surface">
                    <h4 class="second-title">{{ $t('aiUI.batch') }}</h4>
                    <el-form label-position="top" class="field-grid" :disabled="locked" @submit.prevent>
                        <el-form-item :label="$t('sysAI.batchSize')"><el-input-number v-model="settings.execution.maxBatchSize" :min="1" :max="3" /></el-form-item>
                        <el-form-item :label="$t('sysAI.concurrency')"><el-input-number v-model="settings.execution.concurrency" :min="1" :max="2" /></el-form-item>
                    </el-form>
                </section>
                <section class="surface">
                    <h4 class="second-title">{{ $t('aiUI.input') }}</h4>
                    <p class="hint">{{ $t('aiUI.inputHint') }}</p>
                    <el-form label-position="top" class="field-grid" :disabled="locked" @submit.prevent>
                        <el-form-item :label="$t('aiUI.edge')"><el-input-number v-model="settings.imageInput.maxEdge" :min="256" :max="1024" :step="64" /></el-form-item>
                        <el-form-item :label="$t('aiUI.quality')"><el-input-number v-model="settings.imageInput.quality" :min="20" :max="90" :step="5" /></el-form-item>
                    </el-form>
                </section>
                <section class="surface">
                    <h4 class="second-title">{{ $t('aiUI.privacy') }}</h4>
                    <p class="hint">{{ $t('aiUI.originalHelp') }}</p>
                    <el-form label-position="top" class="field-grid" :disabled="locked" @submit.prevent>
                        <el-form-item :label="$t('aiUI.original')"><el-switch v-model="settings.imageInput.allowOriginalFallback" /></el-form-item>
                    </el-form>
                </section>
            </div>
            <FloatingSaveButton :show="!loading" :loading="saving" :dirty="hasUnsavedChanges"
                role="button" :tabindex="locked ? -1 : 0" :aria-disabled="locked" :aria-label="$t('aiUI.save')"
                @click="save" @keydown.enter.prevent="save" @keydown.space.prevent="save" />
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
import FloatingSaveButton from '@/components/FloatingSaveButton.vue';
import AIImageTrial from './AIImageTrial.vue';
import { uploadPlan } from '@/utils/aiSettings';
import { apiJSON, aiErrorText } from '@/utils/aiTags';
import unsavedSettings from '@/mixins/unsavedSettings';
const PROMPT_ID = 'builtin.image-tags.v1';
const newId = prefix => prefix + (globalThis.crypto?.randomUUID?.().replace(/-/g, '') || Date.now().toString(36) + Math.random().toString(36).slice(2));
export default {
    mixins: [unsavedSettings],
    name: 'SysCogAI', components: { AIImageTrial, FloatingSaveButton },
    data() { return {
        tab: 'features', simulate: 'normal', trialBusy: false, open: { name: false, tags: false },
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
                enabled: false, autoNameOnUpload: false, modelId: '', prompt: '', timeout: 10000, maxRetries: 2, fallbackNameType: 'default',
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
        providerModels(id) { return this.settings.models.filter(model => model.providerId === id); },
        providerName(id) { return this.settings.providers.find(provider => provider.id === id)?.name || id; },
        isModelAvailable(model) { return this.settings?.providers.some(provider => provider.id === model.providerId && provider.enabled) || false; },
        modelLabel(m) { return m.model + ' · ' + this.providerName(m.providerId); },
        summary(key) {
            const feature = this.settings.capabilities['image.' + key];
            if (!feature.enabled) return this.$t('aiUI.disabled');
            const model = this.visionModels.find(m => m.id === (feature.modelId || this.settings.defaultVisionModelId));
            if (!model || !this.isModelAvailable(model)) return this.$t('aiUI.notSet');
            const language = feature.language === 'auto' ? this.$t('sysAI.autoLanguage') : feature.language === 'en' ? 'English' : '中文';
            const automatic = key === 'name' ? feature.autoNameOnUpload : feature.autoTagOnUpload;
            return [model.model, language, key === 'name' ? this.$t('aiUI.chars', {n:feature.maxLength}) :
                this.$t('aiUI.tagSummary', {n:feature.maxTags}),
                this.$t(automatic ? (key === 'name' ? 'aiUI.autoName' : 'aiUI.auto') : 'aiUI.manual')].join(' · ');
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
            if (this.locked || !this.isModelAvailable(model)) return;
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
.ai-settings { min-height: 500px; text-align: left; }
.ai-shell { color: var(--el-text-color-primary); padding-bottom: 76px; }
.first-title {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 20px;
    padding-bottom: 12px;
    border-bottom: 2px solid var(--el-color-primary-light-7);
}
.ai-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 24px;
    margin-bottom: 20px;
    border-bottom: 1px solid var(--el-border-color);
}
.ai-tabs button, .fold {
    font: inherit;
    font-size: 14px;
    color: var(--el-text-color-regular);
    background: none;
    cursor: pointer;
    border: 0;
    padding: 0;
}
.ai-tabs button { padding: 4px 0 12px; border-bottom: 2px solid transparent; }
.ai-tabs button[aria-pressed=true] { font-weight: 600; border-color: currentColor; }
.ai-tabs button[aria-pressed=true], .ai-tabs button:hover, .fold:hover, .feature summary {
    color: var(--primary-color-accent);
}
.ai-tabs button:disabled { cursor: wait; }
.ai-shell .floating-save-btn[aria-disabled=true] { opacity: .65; cursor: wait; }
.ai-preview { margin: 20px 0 0; font-size: 12px; text-align: center; color: var(--el-text-color-secondary); }
.settings-grid, .field-grid, .basic-fields, .plan-fields {
    display: grid;
    gap: 20px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
}
.settings-grid { align-items: start; }
.advanced { align-items: stretch; }
.wide { grid-column: 1 / -1; }
.surface {
    min-width: 0;
    padding: 20px 24px;
    background: var(--glass-bg);
    border-radius: 16px;
    border: 1px solid var(--glass-border);
    box-shadow: var(--glass-shadow);
    backdrop-filter: blur(20px) saturate(1.4);
    -webkit-backdrop-filter: blur(20px) saturate(1.4);
}
.second-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 0 0 16px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--el-border-color-lighter);
}
.cap h4 { margin: 0; }
.basic-fields { grid-template-columns: minmax(125px, .5fr) minmax(220px, 1fr); }
.basic .basic-fields { grid-template-columns: minmax(125px, 180px) minmax(245px, 400px) minmax(0, 1fr); }
.plan-fields { align-items: center; }
.ai-tip, .hint, .outcome { font-size: 13px; line-height: 1.6; overflow-wrap: anywhere; }
.ai-tip, .hint { color: var(--el-text-color-regular); margin: 0 0 16px; }
.basic .ai-tip { margin: 0; align-self: center; padding: 10px 14px; border-radius: 8px; background: var(--el-fill-color-light); }
.ai-tip.warn { color: var(--el-color-warning-dark-2); }
.surface :deep(.el-form-item) { min-width: 0; margin: 0; }
.surface :deep(.el-form-item__label) {
    font-weight: 500;
    color: var(--el-text-color-primary);
    margin: 0 0 8px;
    height: auto;
    line-height: 1.5;
}
.surface :deep(.el-form-item__content) { max-width: 400px; }

.surface :deep(.el-input-number) { width: 180px; max-width: 100%; }
.default-model .manage-models { position: absolute; right: 0; bottom: calc(100% + 8px); padding: 0; font-size: 13px; line-height: 21px; }
@media (max-width: 415px) {
    .default-model .manage-models { position: static; margin-bottom: 6px; }
}
.feature, .advanced .surface { container-type: inline-size; }
.feature .field-grid { grid-template-columns: minmax(0, 1fr); }
@container (min-width: 445px) {
    .feature .field-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container (max-width: 410px) {
    .advanced .field-grid { grid-template-columns: minmax(0, 1fr); }
}
.feature details { min-width: 0; padding-top: 14px; border-top: 1px solid var(--el-border-color-lighter); }
.feature summary { cursor: pointer; list-style: none; font-size: 14px; line-height: 1.5; font-weight: 500; }
.feature summary::-webkit-details-marker { display: none; }
.feature summary:after { content: '›'; float: right; transform: rotate(90deg); font-size: 21px; line-height: 20px; }
.feature details[open] summary:after { transform: rotate(-90deg); }
.feature details .el-form-item { margin: 18px 0 0; }
.feature details .prompt :deep(.el-form-item__content) { max-width: 600px; }
.feature details .hint { margin: 8px 0 0; }
.feature details .el-button { margin-top: 10px; }
.fold { display: none; }
.outcome { display: flex; align-items: center; gap: 14px; background: var(--el-color-success-light-9); border-radius: 10px; padding: 12px 14px; }
.outcome .hint { margin: 3px 0 0; }
.badge { white-space: nowrap; font-weight: 600; color: var(--el-color-success-dark-2); background: var(--el-color-success-light-8); padding: 4px 9px; border-radius: 7px; }
.calls-0 { background: var(--el-fill-color-light); }
.calls-0 .badge { background: var(--el-fill-color-darker); color: var(--el-text-color-regular); }
.calls-2 { background: var(--el-color-warning-light-9); }
.calls-2 .badge { background: var(--el-color-warning-light-8); color: var(--el-color-warning-dark-2); }
@media (max-width: 1130px) {
    .basic .basic-fields { grid-template-columns: minmax(120px, 180px) minmax(0, 400px); }
    .basic .ai-tip { grid-column: 1 / -1; }
    .plan-fields { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 1010px) {
    .settings-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 768px) {
    .settings-grid, .field-grid, .basic .basic-fields, .plan-fields, .basic-fields { gap: 14px; }
    .surface { padding: 12px 23px 12px 15px; }
    .surface :deep(.el-form-item__content) { max-width: 100%; }
    .ai-tabs { gap: 8px; justify-content: space-between; margin-bottom: 16px; }
    .ai-tabs button { font-size: 13px; }
    .second-title { margin-bottom: 12px; }
    .cap { margin: 0; }
    .fold { display: flex; align-items: center; text-align: left; width: 100%; gap: 6px; font-size: 12px; line-height: 1.6; justify-content: space-between; padding: 10px 0 2px; overflow-wrap: anywhere; }
    .fold .el-icon { color: var(--primary-color-accent); flex-shrink: 0; }
    .fold[aria-expanded=true] .el-icon { transform: rotate(180deg); }
    .feature-body:not(.expanded) { display: none; }
    .feature-body .hint { margin: 8px 0 12px; }
    .resources .resource-group { margin-bottom: 14px; }
    /* Keep the save target clear of right-aligned switches on narrow screens. */
    .ai-shell .floating-save-btn {
        right: 6px;
        width: 44px;
        height: 44px;
        box-sizing: border-box;
        justify-content: center;
        padding: 0;
        border-radius: 50%;
    }
    .ai-shell :deep(.save-text) { display: none; }
    .resources .card-header, .resources .group-header { padding-right: 23px; }
}
@media (max-width: 565px) {
    .basic .basic-fields, .basic-fields, .feature .field-grid { grid-template-columns: minmax(0, 1fr); }
    .outcome { flex-direction: column; align-items: flex-start; gap: 6px; padding: 10px; }
    .ai-tip, .hint, .badge { font-size: 12px; }
    .default-model .el-button { font-size: 12px; }
}
@media (max-width: 380px) {
    .ai-tabs { gap: 4px; }
    .ai-tabs button { font-size: 12px; }
    .surface { padding: 12px 23px 12px 12px; }
}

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
.resource-group { margin-bottom: 32px; border: 1px solid var(--glass-border); border-radius: 16px; overflow: hidden; background: var(--glass-bg); box-shadow: var(--glass-shadow); text-align: left; }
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
.card-info { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; color: var(--el-text-color-secondary); min-width: 0; }
.card-info svg { flex-shrink: 0; }
.card-info .el-tag { max-width:100%; }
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
