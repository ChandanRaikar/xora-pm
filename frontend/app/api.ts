export async function api<T>(path: string, token?: string, method = 'GET', data?: unknown): Promise<T> {
  const response = await fetch('/api/backend' + path, {
    method,
    headers: {'Content-Type':'application/json', ...(token ? {Authorization:'Bearer '+token} : {})},
    body: data === undefined ? undefined : JSON.stringify(data),
    cache: 'no-store'
  });
  if (!response.ok) {
    const payload = await response.json().catch(()=>({}));
    if (response.status === 401 && token) {
      sessionStorage.removeItem('xora.session');
      window.dispatchEvent(new Event('xora:expired'));
    }
    const detail = payload.detail;
    throw new Error(typeof detail === 'string' ? detail : Array.isArray(detail) ? detail.map((item:{msg:string})=>item.msg).join('; ') : `Request failed (${response.status})`);
  }
  return response.status === 204 ? undefined as T : response.json();
}
