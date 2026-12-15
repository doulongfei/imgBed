<template>
    <section class="trial">
        <h3>{{ $t('aiUI.trial') }}</h3>
        <p>{{ $t('aiUI.trialHint') }}</p>
        <div class="trial-tools">
            <input ref="input" hidden type="file" accept="image/jpeg,image/webp,image/png" @change="pick" />
            <el-button :disabled="busy" @click="$refs.input.click()">{{ $t('aiUI.pick') }}</el-button>
            <el-select v-model="mode" :aria-label="$t('aiUI.trial')" :disabled="busy" @change="clearResult">
                <el-option v-for="key in ['both','name','tags']" :key="key" :label="$t('aiUI.'+key)" :value="key"/>
            </el-select>
            <el-button type="primary" :loading="busy" :disabled="!file || !ready || disabled" @click="run">{{ $t('aiUI.run') }}</el-button>
            <el-button v-if="busy" @click="cancel">{{ $t('sysAI.cancel') }}</el-button>
        </div>
        <div v-if="file" class="source"><img :src="url" alt=""/><span>{{ file.name }}</span></div>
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
    data() { return { mode: 'both', file: null, url: '', busy: false, controller: null, result: null, error: '' }; },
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
            this.clearResult();
            URL.revokeObjectURL(this.url);
            this.file = null;
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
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
.trial h3 { margin:0; font-size:17px; }
.trial p,.result { font-size:13px; line-height:1.65; color:var(--el-text-color-regular); }
.trial-tools,.source,.result { display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
.trial-tools .el-button { margin:0; }
.trial-tools .el-select { width:180px; max-width:100%; }
.source,.result { margin-top:14px; font-size:14px; }
.source img { width:70px; height:60px; border-radius:8px; object-fit:contain; background:var(--el-fill-color); }
.result { background:var(--el-color-primary-light-9); padding:12px; border-radius:10px; }
.result .el-tag { margin:2px 4px; }
@media(max-width:600px){.trial-tools .el-select {width:100%;}}
</style>
