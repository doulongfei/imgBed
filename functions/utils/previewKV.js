// A small object store for isolated Pages previews only. All data stays in
// the preview namespace. The reserved prefix keeps payloads out of file listings.
export const PREVIEW_LIMIT = 2 * 1024 * 1024;

export function previewBucket(kv) {
    const path = key => 'manage@preview@objects@' + key;
    return {
        async put(key, value, opts = {}) {
            const bytes = await new Response(value).arrayBuffer();
            if (bytes.byteLength > PREVIEW_LIMIT) throw new Error('Preview limit: 2 MiB');
            await kv.put(path(key), bytes, { metadata: { contentType: opts.httpMetadata?.contentType || 'application/octet-stream' } });
        },
        async get(key, opts = {}) {
            const { value, metadata } = await kv.getWithMetadata(path(key), 'arrayBuffer');
            if (value == null) return null;
            const size = value.byteLength;
            const offset = opts.range?.offset || 0;
            const bytes = value.slice(offset, offset + (opts.range?.length ?? size));
            return {
                size, body: new Response(bytes).body,
                range: opts.range && { offset, length: bytes.byteLength },
                writeHttpMetadata(headers) {
                    headers.set('Content-Type', metadata?.contentType || 'application/octet-stream');
                    headers.set('Content-Length', String(bytes.byteLength));
                }
            };
        },
        async head(key) { return this.get(key); },
        async delete(key) { await kv.delete(path(key)); }
    };
}
