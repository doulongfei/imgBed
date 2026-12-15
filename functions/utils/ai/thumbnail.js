import jpeg, { init as initJpeg } from '@jsquash/jpeg/decode.js';
import encode, { init as initEncode } from '@jsquash/jpeg/encode.js';
import png, { init as initPng } from '@jsquash/png/decode.js';
import webp, { init as initWebp } from '@jsquash/webp/decode.js';
import resize, { initResize } from '@jsquash/resize';
import jpegWasm from '@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm';
import encodeWasm from '@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm';
import pngWasm from '@jsquash/png/codec/pkg/squoosh_png_bg.wasm';
import webpWasm from '@jsquash/webp/codec/dec/webp_dec.wasm';
import resizeWasm from '@jsquash/resize/lib/resize/pkg/squoosh_resize_bg.wasm';

const formats = {
    'image/jpeg': [jpeg, initJpeg, jpegWasm],
    'image/png': [png, initPng, pngWasm],
    'image/webp': [webp, initWebp, webpWasm]
};
const ready = new Map();

export async function thumbnail(file, mime, { maxEdge = 512, quality = 40 } = {}) {
    // Workers has no DOM ImageData. jSquash only needs its pixel buffer and size.
    globalThis.ImageData ??= class ImageData {
        constructor(data, width, height) { Object.assign(this, { data, width, height }); }
    };
    const [decode, init, wasm] = formats[mime];
    if (!ready.has(mime)) ready.set(mime, init(wasm));
    if (!ready.has('encode')) ready.set('encode', initEncode(encodeWasm));
    await Promise.all([ready.get(mime), ready.get('encode')]);
    let pixels = await decode(await file.arrayBuffer());
    const scale = maxEdge / Math.max(pixels.width, pixels.height);
    if (scale < 1) {
        await initResize(resizeWasm);
        pixels = await resize(pixels, {
            width: Math.max(1, Math.round(pixels.width * scale)),
            height: Math.max(1, Math.round(pixels.height * scale))
        });
    }
    const bytes = new Uint8Array(await encode(pixels, { quality }));
    let raw = '';
    for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return 'data:image/jpeg;base64,' + btoa(raw);
}
