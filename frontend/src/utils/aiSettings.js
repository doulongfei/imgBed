// Stored web preferences can predate the automatic naming switch. Only API
// callers can explicitly request the legacy "ai" mode.
export function ordinaryNameType(stored, configured) {
    const choice = stored || configured;
    return ['origin', 'index', 'short'].includes(choice) ? choice : 'default';
}

// Keep "follow default" as an empty reference. Never choose the first available
// provider when an administrator disables, edits or removes a model.
export function usableModel(config, id) {
    const model = config.models.find(m => m.id === id);
    const provider = config.providers.find(p => p.id === model?.providerId);
    return !!(model?.vision && provider?.enabled && !provider.clearApiKey &&
        (provider.apiKey?.trim() || provider.credential?.configured));
}

export function uploadPlan(config, explicitAI = false) {
    const name = config.capabilities['image.name'];
    const useNaming = explicitAI || name.autoNameOnUpload === true;
    const tags = config.capabilities['image.tags'];
    const nameId = name.modelId || config.defaultVisionModelId;
    const tagId = tags.modelId || config.defaultVisionModelId;
    const canName = usableModel(config, nameId);
    const canTag = usableModel(config, tagId);
    const naming = config.enabled && name.enabled && canName;
    const tagging = config.enabled && tags.enabled && tags.autoTagOnUpload && canTag;
    const eligible = naming && tagging && nameId === tagId;
    const joint = eligible && useNaming && name.combineTags;
    const count = joint ? 1 : Number(!!(naming && useNaming)) + Number(!!tagging);
    const kind = joint ? 'combined' : count === 2 ? 'separate' : count === 0 ? 'none' : tagging ? 'tagsOnly' : 'nameOnly';
    const reason = !config.enabled ? 'paused' : !naming ? 'noName' : !useNaming ? 'ordinary' : !tagging ? 'noAuto' :
        nameId !== tagId ? 'different' : !name.combineTags ? 'separateHint' : 'jointHint';
    return { nameId, tagId, canName, canTag, eligible, count, kind, reason };
}
