import { describe, it, expect } from 'vitest';
import worker from '../src/index';

describe('Edge Worker', () => {
  it('responds to OPTIONS with no Origin by omitting Access-Control-Allow-Origin and setting Vary: Origin', async () => {
    const request = new Request('http://localhost/api/telemetry', { method: 'OPTIONS' });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(response.headers.get('Vary')).toBe('Origin');
  });

  it('echoes allow-listed Origin and sets Vary: Origin on OPTIONS and GET', async () => {
    const optionsReq = new Request('http://localhost/api/telemetry', {
      method: 'OPTIONS',
      headers: { Origin: 'https://axim.us.com' }
    });
    const optionsRes = await worker.fetch(optionsReq, {} as any, {} as any);
    expect(optionsRes.status).toBe(204);
    expect(optionsRes.headers.get('Access-Control-Allow-Origin')).toBe('https://axim.us.com');
    expect(optionsRes.headers.get('Vary')).toBe('Origin');

    const getReq = new Request('http://localhost/api/health', {
      method: 'GET',
      headers: { Origin: 'https://axim.us.com' }
    });
    const getRes = await worker.fetch(getReq, {} as any, {} as any);
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('Access-Control-Allow-Origin')).toBe('https://axim.us.com');
    expect(getRes.headers.get('Vary')).toBe('Origin');
  });

  it('omits Access-Control-Allow-Origin for disallowed Origin on GET /api/health and OPTIONS', async () => {
    const getReq = new Request('http://localhost/api/health', {
      method: 'GET',
      headers: { Origin: 'https://evil.example' }
    });
    const getRes = await worker.fetch(getReq, {} as any, {} as any);
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(getRes.headers.get('Vary')).toBe('Origin');

    const optionsReq = new Request('http://localhost/api/telemetry', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example' }
    });
    const optionsRes = await worker.fetch(optionsReq, {} as any, {} as any);
    expect(optionsRes.status).toBe(204);
    expect(optionsRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(optionsRes.headers.get('Vary')).toBe('Origin');
  });

  it('omits Access-Control-Allow-Origin on GET /api/health when no Origin header is sent', async () => {
    const request = new Request('http://localhost/api/health', { method: 'GET' });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('health check returns status', async () => {
    const request = new Request('http://localhost/health', { method: 'GET' });
    const response = await worker.fetch(request, {} as any, {} as any);
    const data: any = await response.json();
    expect(data.status).toBe('healthy');
  });

  it('health check returns status even with subpath', async () => {
    const request = new Request('http://localhost/personalitytest/health', { method: 'GET' });
    const response = await worker.fetch(request, {} as any, {} as any);
    const data: any = await response.json();
    expect(data.status).toBe('healthy');
  });

  it('telemetry accepts valid payload', async () => {
    const request = new Request('http://localhost/api/telemetry', {
      method: 'POST',
      body: JSON.stringify([{ event: 'test', sessionId: '123', timestamp: new Date().toISOString(), metadata: { some: 'data' } }])
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(204);

  });

  it('telemetry accepts valid payload even with subpath', async () => {
    const request = new Request('http://localhost/personalitytest/api/telemetry', {
      method: 'POST',
      body: JSON.stringify([{ event: 'test', sessionId: '123', timestamp: new Date().toISOString() }])
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(204);

  });

  it('telemetry rejects invalid schema payload (missing event)', async () => {
    const request = new Request('http://localhost/api/telemetry', {
      method: 'POST',
      body: JSON.stringify([{ sessionId: '123', timestamp: new Date().toISOString() }])
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(400); const data: any = await response.json(); expect(data.error).toBeDefined();
  });

  it('telemetry rejects invalid schema payload (missing sessionId)', async () => {
    const request = new Request('http://localhost/api/telemetry', {
      method: 'POST',
      body: JSON.stringify([{ event: 'test', timestamp: new Date().toISOString() }])
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(400); const data: any = await response.json(); expect(data.error).toBeDefined();
  });

  it('telemetry rejects large payloads', async () => {
    const request = new Request('http://localhost/api/telemetry', {
      method: 'POST',
      headers: { 'content-length': '70000' },
      body: JSON.stringify([{ event: 'test', sessionId: '123', timestamp: new Date().toISOString() }])
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(413);
  });

  it('telemetry accepts valid payload on /api/telemetry/events', async () => {
    const request = new Request('http://localhost/api/telemetry/events', {
      method: 'POST',
      body: JSON.stringify([{ event: 'test', sessionId: '123', timestamp: new Date().toISOString() }])
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(204);

  });

  it('telemetry accepts valid payload on /api/v1/telemetry', async () => {
    const request = new Request('http://localhost/api/v1/telemetry', {
      method: 'POST',
      body: JSON.stringify([{ event: 'test', sessionId: '123', timestamp: new Date().toISOString() }])
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(204);

  });

  it('creates and retrieves a share link', async () => {
    // Note: the test mock env needs to have a PERSONALITY_CACHE_KV
    const request = new Request('http://localhost/api/results/share', {
      method: 'POST',
      body: JSON.stringify({ result: { archetype: 'Explorer', thetaScores: { O: 0.5, C: -0.1 } } }),
      headers: { 'Content-Type': 'application/json' }
    });

    // We mock ctx and env
    let kvStore: Record<string, string> = {};
    const env: any = {
      PERSONALITY_CACHE_KV: {
        put: async (k: string, v: string) => { kvStore[k] = v; },
        get: async (k: string) => kvStore[k],
      }
    };
    const ctx: any = { waitUntil: (p: any) => p };

    const res = await worker.fetch(request, env, ctx);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.shareId).toBeDefined();

    const getReq = new Request(`http://localhost/api/results/${data.shareId}`);
    const getRes = await worker.fetch(getReq, env, ctx);
    expect(getRes.status).toBe(200);
    const getData: any = await getRes.json();
    expect(getData.archetype).toBe('Explorer');
  });
});

  it('benchmarks returns cache control headers', async () => {
    const request = new Request('http://localhost/api/v1/personality/benchmarks', { method: 'GET' });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  });

  it('telemetry rejects invalid trait floats', async () => {
    const request = new Request('http://localhost/api/telemetry', {
      method: 'POST',
      body: JSON.stringify([{ event: 'test', sessionId: '123', timestamp: new Date().toISOString(), metadata: { scores: { O: 1000 } } }])
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(400);
  });

  it('telemetry rejects invalid session ID strings', async () => {
    const request = new Request('http://localhost/api/telemetry', {
      method: 'POST',
      body: JSON.stringify([{ event: 'test', sessionId: 'invalid session id spaces', timestamp: new Date().toISOString() }])
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(400);
  });
