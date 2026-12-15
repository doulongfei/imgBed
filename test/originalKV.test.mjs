import { test } from 'node:test';
import assert from 'node:assert/strict';
import { originalKV } from '../functions/utils/originalKV.js';

function fixture() {
    const data = new Map();
    const table = {version: 1, channel: 'archive', records: {
        'one.png': {time: 10, id: null, from: null, patch: {Channel: 'TelegramNew', TgFileId: 'doc'}},
        'two.png': {time: 20, id: 'abc', from: null, patch: {}},
    }};
    const raw = {
        async get(k) { return data.get(k)?.value ?? null; },
        async getWithMetadata(k) { return data.get(k) ?? { value: null, metadata: null }; },
        async put(k, value, { metadata } = {}) { data.set(k, {value, metadata}); },
        async delete(k) { data.delete(k); },
        async list({ prefix }) {
            return { keys: [...data.keys()].filter(k => k.startsWith(prefix))
                .map(name => ({name, metadata:data.get(name).metadata})), list_complete: true };
        },
    };
    data.set('manage@migration@v279', {value: JSON.stringify(table)});
    data.set('manage@index@operation_old', {value: 'old'});
    return { raw, db:originalKV(raw) };
}
test('management writes and list are independent of old queue and migration table', async () => {
    const {raw, db} = fixture();
    const key = 'manage@index@operation_old';
    assert.equal(await db.get(key), null);
    await db.put(key, 'new');
    assert.equal(await raw.get(key), 'old');
    assert.deepEqual((await db.list({prefix:'manage@'})).keys.map(x => x.name), [key]);
    await db.delete(key);
    assert.equal((await db.list({prefix:'manage@index@operation_'})).keys.length, 0);
    assert.equal(await raw.get(key), 'old');
});
test('verified joins retain ACLs and cannot resurrect deleted or overwritten files', async () => {
    const {raw, db} = fixture();
    const original = {TimeStamp:10, ListType:'Block', Label:'keep'};
    await raw.put('one.png', '', {metadata:original});
    const item = await db.getWithMetadata('one.png');
    assert.equal(item.value, '');
    assert.deepEqual(item.metadata, {...original, ChannelName:'archive', Channel:'TelegramNew', TgFileId:'doc'});
    assert.deepEqual((await db.list()).keys[0].metadata, item.metadata);
    assert.equal(original.Channel, undefined);
    await db.delete('one.png');
    assert.equal((await db.getWithMetadata('one.png')).metadata,null);
    const replacement = {TimeStamp:11};
    await db.put('one.png', '', {metadata:replacement});
    assert.deepEqual((await db.getWithMetadata('one.png')).metadata, replacement);
});
test('an existing Telegram file must match its original ID and timestamp', async () => {
    const {raw, db} = fixture();
    const metadata = {TimeStamp:20,Channel:'TelegramNew',TgFileId:'abc',TgBotToken:'test',TgChatId:'test'};
    await raw.put('two.png', '', {metadata});
    assert.deepEqual((await db.getWithMetadata('two.png')).metadata, {
        TimeStamp:20,Channel:'TelegramNew',TgFileId:'abc',ChannelName:'archive'
    });
    await raw.put('two.png', '', {metadata:{...metadata,TgFileId:'different'}});
    assert.equal((await db.getWithMetadata('two.png')).metadata.ChannelName, undefined);
});
