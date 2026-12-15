import { previewBucket } from './utils/previewKV.js';
import { withProjectHeaders } from './utils/projectHeaders.js';

// 自定义适配器通过请求上下文声明平台；Pages 使用原生 Functions 入口。
// 覆盖同名环境变量，避免用户配置将 Pages/Workers 误判为 Node。
export async function onRequest(context) {
    if (context.env.IMGBED_PREVIEW_KV === '1') {
        const host = new URL(context.request.url).hostname;
        if (!(host.endsWith('.imgbed-d8i.pages.dev') || ['localhost', '127.0.0.1'].includes(host))
            || !context.env.img_url || !context.env.BASIC_PASS || !context.env.AUTH_CODE) {
            return new Response('Preview configuration unavailable', { status: 503 });
        }
        context.env.img_r2 = previewBucket(context.env.img_url);
    }
    const runtime = context.data.serverRuntime;
    context.env.SERVER_RUNTIME = runtime === 'node' || runtime === 'worker' ? runtime : 'pages';
    return withProjectHeaders(await context.next());
}
