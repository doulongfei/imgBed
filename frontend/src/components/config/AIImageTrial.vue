<template>
    <section class="trial">
        <h4>{{ $t('aiUI.trial') }}</h4>
        <p>{{ $t('aiUI.trialHint') }}</p>
        <input ref="input" hidden type="file" accept="image/jpeg,image/webp,image/png" @change="pick" />
        <button type="button" class="drop" :disabled="busy || disabled" :class="{ dragging }"
            @click="$refs.input.click()" @dragover.prevent="dragging=true" @dragleave="dragging=false"
            @drop.prevent="dragging=false; selectFile($event.dataTransfer.files[0])">
            <img v-if="file" :src="url" alt="" />
            <el-icon v-else><UploadFilled /></el-icon>
            <strong v-if="file">{{ file.name }}</strong>
            <span>{{ $t('aiUI.drop') }}</span>
        </button>
        <div class="trial-tools">
            <span>{{ $t('aiUI.trialMode') }}</span>
            <el-select v-model="mode" :aria-label="$t('aiUI.trialMode')" :disabled="busy" @change="clearResult">
                <el-option v-for="key in ['both','name','tags']" :key="key" :label="$t('aiUI.'+key)" :value="key"/>
            </el-select>
            <el-button type="primary" :loading="busy" :disabled="!file || !ready || disabled" @click="run">{{ $t('aiUI.run') }}</el-button>
            <el-button v-if="busy" @click="cancel">{{ $t('sysAI.cancel') }}</el-button>
        </div>
        <p v-if="!ready">{{ $t('aiUI.selectFirst') }}</p>
        <p v-else>{{ $t('aiUI.target') }} {{ targets.join(' · ') }}</p>
        <el-alert v-if="error" :title="error" type="error" :closable="false" />
        <div v-if="result" class="result" role="status">
            <strong v-if="result.stem">{{ result.stem }}{{ extension }}</strong>
            <div v-if="result.tags"><el-tag v-for="tag in result.tags" :key="tag">{{ tag }}</el-tag><span v-if="!result.tags.length">{{ $t('aiUI.emptyTags') }}</span></div>
            <span>{{ $t('aiUI.stats', { n: result.requests, ms: result.elapsedMs }) }}</span>
        </div>
    </section>
</template>
<script>
import { apiJSON, aiErrorText, renderPreview } from '@/utils/aiTags';
import { uploadPlan } from '@/utils/aiSettings';
function toDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('INVALID_IMAGE'));
        reader.readAsDataURL(file);
    });
}
export default {
    props: { draft: { type: Object, required: true }, disabled: Boolean },
    emits: ['busy'],
    data() { return { mode: 'both', dragging: false, file: null, url: '', busy: false, controller: null, result: null, error: '' }; },
    computed: {
        plan() { return uploadPlan(this.draft, true); },
        ready() { return (this.mode === 'tags' || this.plan.canName) && (this.mode === 'name' || this.plan.canTag); },
        targets() {
            const ids = [this.mode !== 'tags' && this.plan.nameId, this.mode !== 'name' && this.plan.tagId];
            return this.draft.models.filter(m => ids.includes(m.id)).map(m => m.model + ' / ' +
                this.draft.providers.find(p => p.id === m.providerId)?.name);
        },
        extension() { return this.file?.name.match(/\.(?:webp|png|jpe?g)$/i)?.[0] || ''; }
    },
    watch: { draft() { this.cancel(); this.clearResult(); } },
    beforeUnmount() { this.cancel(); URL.revokeObjectURL(this.url); },
    methods: {
        cancel() { this.controller?.abort(); },
        clearResult() { this.result = null; this.error = ''; },
        pick(event) {
            this.selectFile(event.target.files?.[0]);
            event.target.value = '';
        },
        selectFile(file) {
            if (!file || this.busy || this.disabled) return;
            this.clearResult();
            URL.revokeObjectURL(this.url);
            this.file = null;
            if (!['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size > 12 * 1024 * 1024) {
                this.error = this.$t('aiUI.badFile'); return;
            }
            this.file = file;
            this.url = URL.createObjectURL(file);
        },
        async run() {
            if (this.busy || !this.file || !this.ready) return;
            this.clearResult();
            this.busy = true;
            this.$emit('busy', true);
            this.controller = new AbortController();
            const { signal } = this.controller;
            try {
                const image = await toDataURL(await renderPreview(this.file, signal, this.draft.imageInput));
                signal.throwIfAborted();
                const result = await apiJSON('/api/manage/ai/test?type=image', {
                    method: 'POST', signal, headers: { 'Content-Type':'application/json' },
                    body: JSON.stringify({ image, mode: this.mode, config: this.draft })
                });
                if (!signal.aborted) this.result = result;
            } catch (error) {
                if (!signal.aborted) this.error = aiErrorText(error, this.$t, this.$te);
            } finally {
                this.busy = false;
                this.$emit('busy', false);
                this.controller = null;
            }
        }
    }
};
</script>
<style scoped>
.trial { text-align:left; overflow-wrap:anywhere; }
.trial h4 { margin: 0 0 16px; padding-bottom: 8px; border-bottom: 1px solid var(--el-border-color-lighter); }
.drop {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 116px;
    margin: 16px 0;
    padding: 16px;
    color: var(--el-text-color-regular);
    background: var(--el-fill-color-blank);
    border: 1px dashed var(--el-border-color-darker);
    border-radius: 10px;
    cursor: pointer;
    font-size: 14px;
}
.drop:not(:disabled):is(:hover, .dragging) { border-color: var(--el-color-primary); color: var(--el-color-primary); background: var(--el-color-primary-light-9); }
.drop:disabled { cursor: wait; }
.drop > * { pointer-events: none; max-width: 100%; overflow-wrap: anywhere; }
.drop .el-icon { font-size: 30px; }
.drop img { max-height: 96px; object-fit: contain; }
.trial-tools { font-size: 14px; }
.trial p,.result { font-size:13px; line-height:1.65; color:var(--el-text-color-regular); }
.trial-tools,.result { display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
.trial-tools .el-button { margin:0; }
.trial-tools .el-select { width:180px; max-width:100%; }
.result { margin-top:14px; font-size:14px; }
.result { background:var(--el-color-primary-light-9); padding:12px; border-radius:10px; }
.result .el-tag { margin:2px 4px; }
@media(max-width:600px){.trial-tools .el-select {width:100%;}}
</style>
