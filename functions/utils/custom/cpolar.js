import { validateSession } from '../auth/sessionManager.js';

const site = 'https://dashboard.cpolar.com';
const reply = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

// The Pages runtime has HTMLRewriter but no browser DOM or ambient cookie jar.
export async function readTunnels(user, password, fetcher = fetch) {
    const cookies = new Map();
    const signal = AbortSignal.timeout(12000);
    async function request(path, body) {
        const headers = { Accept: 'text/html' };
        if (cookies.size) headers.Cookie = [...cookies].map(([k, v]) => k + '=' + v).join('; ');
        if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
        const res = await fetcher(site + path, { method: body ? 'POST' : 'GET', body, signal, headers, redirect: 'manual' });
        for (const cookie of res.headers.getSetCookie?.() ?? res.headers.getAll('Set-Cookie')) {
            const pair = cookie.split(';', 1)[0];
            const i = pair.indexOf('=');
            if (i > 0) cookies.set(pair.slice(0, i), pair.slice(i + 1));
        }
        return res;
    }
    const login = await request('/login');
    if (!login.ok) throw new Error('Login page unavailable');
    let token;
    await new HTMLRewriter().on('input[name="csrf_token"]', {
        element(el) { token = el.getAttribute('value'); }
    }).transform(login).arrayBuffer();
    if (!token) throw new Error('Missing form field');
    const auth = await request('/login', new URLSearchParams({ login: user, password, csrf_token: token }));
    await auth.body?.cancel();
    if (![200, 302, 303].includes(auth.status) || !cookies.size) throw new Error('Login unavailable');
    const status = await request('/status');
    if (!status.ok) throw new Error('Status unavailable');
    const tunnels = [];
    let cells, link, readingLink, foundTable = false;
    await new HTMLRewriter()
        .on('table tbody', { element() { foundTable = true; } })
        .on('table tbody tr', { element(el) {
            cells = [];
            link = null;
            el.onEndTag(() => {
                if (cells.length < 4 || !link) return;
                const [name, region, localAddress, createdAt] = cells.map(value => value.trim());
                tunnels.push({ name, region, localAddress, createdAt, url: link.trim() });
            });
        } })
        .on('table tbody tr td', { element() { cells.push(''); }, text(t) { cells[cells.length - 1] += t.text; } })
        .on('table tbody tr a', { element(el) {
            if (link !== null) return;
            link = '';
            readingLink = true;
            const href = el.getAttribute('href');
            el.onEndTag(() => { readingLink = false; link = link.trim() || href || ''; });
        }, text(t) { if (readingLink) link += t.text; } })
        .transform(status).arrayBuffer();
    if (!foundTable) throw new Error('Unknown status format');
    return tunnels;
}

export async function onRequest({ request, env }) {
    if (request.method !== 'GET') return reply({ error: 'METHOD_NOT_ALLOWED' }, 405);
    if (!(await validateSession(env, request, 'admin')).valid) return reply({ error: 'AUTH_REQUIRED' }, 401);
    const query = new URL(request.url).searchParams;
    if (['dou', 'n', 'p'].some(k => query.has(k))) return reply({ error: 'USE_SERVER_CREDENTIALS' }, 400);
    if (!env.CPOLAR_NAME || !env.CPOLAR_PWD) return reply({ error: 'CPOLAR_NOT_CONFIGURED' }, 503);
    try { return reply(await readTunnels(env.CPOLAR_NAME, env.CPOLAR_PWD)); }
    catch { return reply({ error: 'CPOLAR_UNAVAILABLE' }, 502); }
}
