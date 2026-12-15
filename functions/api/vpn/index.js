// Keep the original UTC daily feed and text response. Only allow numeric feed IDs.
export function dailyFeedUrl(sub, type, date = new Date()) {
    if (!/^\d{1,10}$/.test(sub)) return null;
    const [year, month, day] = date.toISOString().slice(0, 10).split('-');
    const suffix = type === 'v2ray' ? 'txt' : 'yaml';
    return 'https://clash-meta.github.io/uploads/' + year + '/' + month + '/' + sub + '-' + year + month + day + '.' + suffix;
}

export async function onRequest({ request }) {
    if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
    const query = new URL(request.url).searchParams;
    const url = dailyFeedUrl(query.get('sub') ?? '0', query.get('type'));
    if (!url) return new Response('Invalid sub', { status: 400 });
    try {
        const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
        if (res.ok) return new Response(res.body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' } });
        await res.body?.cancel();
    } catch { /* Preserve the old empty body for unavailable daily feeds. */ }
    return new Response('');
}
