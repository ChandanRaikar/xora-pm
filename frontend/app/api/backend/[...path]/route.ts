import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
type Context = {params: Promise<{path: string[]}>};

async function proxy(request: NextRequest, context: Context) {
  const {path} = await context.params;
  const base = (process.env.API_INTERNAL_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const url = base + '/api/v1/' + path.map(encodeURIComponent).join('/') + request.nextUrl.search;
  const headers = new Headers();
  for (const key of ['authorization', 'content-type']) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  try {
    const response = await fetch(url, {
      method: request.method, headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
      cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(15000)
    });
    const resultHeaders = new Headers({'Cache-Control':'no-store'});
    const contentType = response.headers.get('content-type');
    if (contentType) resultHeaders.set('Content-Type', contentType);
    return new Response(response.status === 204 ? null : response.body, {status: response.status, headers: resultHeaders});
  } catch {
    return Response.json({detail: 'Backend unavailable. Check that the API container is running.'}, {status: 502});
  }
}
export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
