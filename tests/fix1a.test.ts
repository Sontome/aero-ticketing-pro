import { describe, expect, test } from 'bun:test';
import { classifyCheck, classifyFix, fixBlockReason, formatCountdown, formatVnDateTime, logResponse } from '../src/lib/fix1a';
import { callFix, runCheck } from '../src/services/fix1a';

const okBody = { pnr: 'AAAAAA', chang: [], passengers: [], paymentstatus: false, tongbillgiagoc: 0, doituong: 'ADT', giavegoc: 0, status: 'OK', kakaomess: '' };
const gate = { lastCheck: 'error' as const, cooldownSeconds: 0, checking: false, fixing: false };

describe('Check status classification', () => {
  test('HTTP 200 + object + status OK is normal even with empty fields', () => expect(classifyCheck(200, okBody).ok).toBe(true));
  test('non-200 is error', () => expect(classifyCheck(500, okBody).ok).toBe(false));
  test('text body is error', () => expect(classifyCheck(200, undefined).ok).toBe(false));
  test('array or string JSON is error', () => { expect(classifyCheck(200, [okBody]).ok).toBe(false); expect(classifyCheck(200, 'OK').ok).toBe(false); });
  test('status other than "OK" is error', () => { expect(classifyCheck(200, { ...okBody, status: 'ok' }).ok).toBe(false); expect(classifyCheck(200, { pnr: 'AAAAAA' }).ok).toBe(false); });
  test('non-object response stored as first 500 chars', () => { const raw = 'x'.repeat(800); expect(logResponse(undefined, raw)).toEqual({ raw: 'x'.repeat(500) }); expect(logResponse(okBody, '')).toEqual(okBody); });
});

describe('Fix button gate', () => {
  test('enabled only when last check error, no cooldown, not checking, not fixing', () => expect(fixBlockReason(gate)).toBeNull());
  test('disabled when last check OK', () => expect(fixBlockReason({ ...gate, lastCheck: 'ok' })).toBe('Hệ thống đang hoạt động bình thường, không cần Fix'));
  test('disabled before any check', () => expect(fixBlockReason({ ...gate, lastCheck: null })).not.toBeNull());
  test('disabled during cooldown with mm:ss', () => expect(fixBlockReason({ ...gate, cooldownSeconds: 125 })).toBe('Chỉ chạy lại Fix sau 02:05'));
  test('disabled while checking or fixing', () => { expect(fixBlockReason({ ...gate, checking: true })).not.toBeNull(); expect(fixBlockReason({ ...gate, fixing: true })).not.toBeNull(); });
});

describe('Fix result mapping', () => {
  test('200 + success true is success', () => expect(classifyFix(200, { success: true }).kind).toBe('success'));
  test('200 without success true is error', () => expect(classifyFix(200, { success: false }).kind).toBe('error'));
  test('409 is already running', () => expect(classifyFix(409, null)).toEqual({ kind: 'running', message: 'already running' }));
  test('403 is forbidden', () => expect(classifyFix(403, null).kind).toBe('forbidden'));
});

describe('Formatting', () => {
  test('countdown mm:ss rounds up', () => { expect(formatCountdown(300)).toBe('05:00'); expect(formatCountdown(59.2)).toBe('01:00'); expect(formatCountdown(-3)).toBe('00:00'); });
  test('Vietnam time HH:mm:ss dd/MM/yyyy regardless of device timezone', () => { expect(formatVnDateTime('2026-11-30T17:05:09Z')).toBe('00:05:09 01/12/2026'); expect(formatVnDateTime(null)).toBeNull(); });
});

describe('Mocked network (no real API)', () => {
  test('check calls GET checkvechoVNA with accept header', async () => {
    let seen: { url: string; init?: RequestInit } | null = null;
    const r = await runCheck('https://api.test', 'AAAAAA', 1000, (async (url: string, init?: RequestInit) => { seen = { url, init }; return new Response(JSON.stringify(okBody), { status: 200 }); }) as typeof fetch);
    expect(seen!.url).toBe('https://api.test/checkvechoVNA?pnr=AAAAAA');
    expect((seen!.init!.headers as Record<string, string>).accept).toBe('*/*');
    expect(r.status).toBe('ok');
  });
  test('network/CORS failure is error', async () => {
    const r = await runCheck('https://api.test', 'AAAAAA', 1000, (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch);
    expect(r.status).toBe('error'); expect(r.httpStatus).toBeNull();
  });
  test('timeout aborts and is error', async () => {
    const hang = ((_u: string, init?: RequestInit) => new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))))) as typeof fetch;
    const r = await runCheck('https://api.test', 'AAAAAA', 20, hang);
    expect(r.status).toBe('error'); expect(r.message).toBe('Hết thời gian chờ');
  });
  test('text error body is error and stored raw', async () => {
    const r = await runCheck('https://api.test', 'AAAAAA', 1000, (async () => new Response('Internal error 1A', { status: 200 })) as typeof fetch);
    expect(r.status).toBe('error'); expect(r.response).toEqual({ raw: 'Internal error 1A' });
  });
  test('fix posts user_id JSON to /api/admin/fix1a', async () => {
    let body = ''; let url = '';
    const r = await callFix('https://api.test', 'user-1', 1000, (async (u: string, init?: RequestInit) => { url = u; body = String(init?.body); return new Response('{"success":true}', { status: 200 }); }) as typeof fetch);
    expect(url).toBe('https://api.test/api/admin/fix1a'); expect(JSON.parse(body)).toEqual({ user_id: 'user-1' }); expect(r.kind).toBe('success');
  });
});
