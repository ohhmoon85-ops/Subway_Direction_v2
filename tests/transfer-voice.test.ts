/** 탑승 중 환승역 도착 음성: 핵심만 (어디서 · 무슨 노선 · 어느 방면). 최종 도착역에서는 읽지 않는다. */
import { describe, expect, it } from 'vitest';
import { SEED_SIGNS } from '@/data/seed-signs';
import { buildGuide } from '@/lib/guide-view';
import { transferVoice } from '@/lib/guide-text';
import { stationByKo } from '@/lib/network';
import type { Sign } from '@/lib/types';

const loc = (stationId: string): Sign => ({
  id: 'LOCATION', stationId, spot: { ko: '' }, mode: 'platform', mappings: [], status: 'active',
  keyVersion: 0, createdBy: '', createdAt: '', updatedAt: '', version: 0,
});

describe('환승역 도착 음성', () => {
  it('매교 → 강남: "정자 환승. 신분당선 신사 방면"', () => {
    const g = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'ko')!;
    expect(transferVoice(g, 0, 'ko')).toBe('정자 환승. 신분당선 신사 방면');
  });

  it('외국어도 짧게', () => {
    const en = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'en')!;
    expect(transferVoice(en, 0, 'en')).toBe('Transfer at Jeongja. Shinbundang Line, Towards Sinsa.');
    const ja = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'ja')!;
    expect(transferVoice(ja, 0, 'ja')).toMatch(/^Jeongjaで乗り換え。/);
  });

  it('서울역 4호선 기둥 → 강남: 사당에서 2호선 (2호선은 내선·외선으로)', () => {
    const g = buildGuide(SEED_SIGNS.find((s) => s.id === 'SEO-401-A')!, 'gangnam', SEED_SIGNS, 'ko')!;
    const v = transferVoice(g, 0, 'ko');
    expect(v).toMatch(/^사당 환승\. 2호선 /);
    expect(v.length).toBeLessThan(40); // 핵심만
  });

  it('마지막 구간(최종 도착)에서는 읽지 않는다', () => {
    const g = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'ko')!;
    expect(transferVoice(g, 1, 'ko')).toBe('');
    const direct = buildGuide(loc(stationByKo('매교')!.id), stationByKo('정자')!.id, [], 'ko')!;
    expect(transferVoice(direct, 0, 'ko')).toBe('');
  });
});
