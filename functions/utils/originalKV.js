// Optional in-place upgrade. File keys stay in the original namespace. The
// previous release's settings, index and operation queue remain untouched.
const MANAGE = 'manage@';
const PREFIX = 'manage@v279@';
const MAP_KEY = 'manage@migration@v279';
const physical = key => key.startsWith(MANAGE) ? PREFIX + key.slice(MANAGE.length) : key;

function needsLookup(m) {
    return m?.TimeStamp && ((!m.Channel && !m.TgFileId) ||
        (m.Channel === 'TelegramNew' && (!m.ChannelName || m.ChannelName === 'Telegram_env')));
}

function project(key, m, map) {
    if (!m) return m;
    let result = m;
    if (needsLookup(m) && Object.hasOwn(map.records, key)) {
        const record = map.records[key];
        // Never substitute another upload, even if a path was reused.
        if (record.time === m.TimeStamp && record.id === (m.TgFileId || null)
            && record.from === (m.ChannelName || null)) {
            result = { ...m, ...record.patch, ChannelName: map.channel };
        }
    }
    if (result.Channel === 'TelegramNew' && result.ChannelName && result.ChannelName !== 'Telegram_env'
        && (result.TgBotToken || result.TgChatId)) {
        result = { ...result };
        delete result.TgBotToken;
        delete result.TgChatId;
    }
    return result;
}

export function originalKV(raw) {
    let pending;
    function lookup() {
        pending ??= raw.get(MAP_KEY).then(value => {
            const table = JSON.parse(value);
            if (table?.version !== 1 || !table.channel || !table.records) {
                throw new Error('Missing verified migration table');
            }
            return table;
        });
        return pending;
    }
    return {
        get(key, options) { return raw.get(physical(key), options); },
        put(key, value, options) { return raw.put(physical(key), value, options); },
        delete(key, options) { return raw.delete(physical(key), options); },
        async getWithMetadata(key, options) {
            const item = await raw.getWithMetadata(physical(key), options);
            if (!item?.metadata || key.startsWith(MANAGE)) return item;
            return { ...item, metadata: project(key, item.metadata, needsLookup(item.metadata) ? await lookup() : null) };
        },
        async list(options = {}) {
            const prefix = options.prefix || '';
            const page = await raw.list({ ...options, prefix: physical(prefix) });
            const visible = page.keys.filter(k => !k.name.startsWith(MANAGE) || k.name.startsWith(PREFIX));
            const table = visible.some(k => !k.name.startsWith(MANAGE) && needsLookup(k.metadata)) ? await lookup() : null;
            const keys = visible.map(k => {
                if (k.name.startsWith(PREFIX)) return { ...k, name: MANAGE + k.name.slice(PREFIX.length) };
                return k.metadata ? { ...k, metadata: project(k.name, k.metadata, table) } : k;
            });
            return { ...page, keys };
        },
    };
}
