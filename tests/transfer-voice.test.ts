/** 탑승 중 환승역 도착 음성: 핵심만 (어디서 · 무슨 노선 · 어느 방면). 최종 도착역에서는 읽지 않는다. */
import { describe, expect, it } from 'vitest';
import { SEED_SIGNS } from '@/data/seed-signs';
import { buildGuide } from '@/lib/guide-view';
import { resultVoice, transferVoice } from '@/lib/guide-text';
import { stationByKo } from '@/lib/network';
import type { Sign } from '@/lib/types';

const loc = (stationId: string): Sign => ({
  id: 'LOCATION', stationId, spot: { ko: '' }, mode: 'platform', mappings: [], status: 'active',
  keyVersion: 0, createdBy: '', createdAt: '', updatedAt: '', version: 0,
});

describe('환승역 도착 음성', () => {
  it('매교 → 강남: "환승하세요. 신분당선 신사 방면"', () => {
    const g = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'ko')!;
    expect(transferVoice(g, 0, 'ko')).toBe('환승하세요. 신분당선 신사 방면');
  });

  it('외국어도 짧게', () => {
    const en = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'en')!;
    expect(transferVoice(en, 0, 'en')).toBe('Change trains. Shinbundang Line, Towards Sinsa.');
    const ja = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'ja')!;
    expect(transferVoice(ja, 0, 'ja')).toBe('乗り換えてください。Shinbundang Line、Sinsa方面');
    const fr = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'fr')!;
    expect(transferVoice(fr, 0, 'fr')).toBe('Changez de ligne. Shinbundang Line, Direction Sinsa.');
  });

  it('서울역 4호선 기둥 → 강남: 사당에서 2호선 (순환선도 ○○ 방면)', () => {
    const g = buildGuide(SEED_SIGNS.find((s) => s.id === 'SEO-401-A')!, 'gangnam', SEED_SIGNS, 'ko')!;
    const v = transferVoice(g, 0, 'ko');
    expect(v).toBe('환승하세요. 2호선 강남 방면'); // 순환선도 "○○ 방면"으로
    const fr = buildGuide(SEED_SIGNS.find((s) => s.id === 'SEO-401-A')!, 'gangnam', SEED_SIGNS, 'fr')!;
    expect(transferVoice(fr, 0, 'fr')).toBe('Changez de ligne. Ligne 2, Direction Gangnam.');
  });

  it('마지막 구간(최종 도착)에서는 읽지 않는다', () => {
    const g = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'ko')!;
    expect(transferVoice(g, 1, 'ko')).toBe('');
    const direct = buildGuide(loc(stationByKo('매교')!.id), stationByKo('정자')!.id, [], 'ko')!;
    expect(transferVoice(direct, 0, 'ko')).toBe('');
  });
});

describe('결과 음성: 핵심 한마디', () => {
  const sign = (id: string) => SEED_SIGNS.find((s) => s.id === id)!;
  it('기둥 QR: 왼쪽·오른쪽 한마디 (프랑스어 "Allez à droite.")', () => {
    const g = buildGuide(sign('SEO-401-A'), 'gangnam', SEED_SIGNS, 'fr')!;
    expect(g.legs[0].side).toBe('right');
    expect(resultVoice(g, 'fr', false)).toBe('Allez à droite.');
    expect(resultVoice(buildGuide(sign('SEO-401-A'), 'gangnam', SEED_SIGNS, 'ko')!, 'ko', false)).toBe('오른쪽으로 가세요');
  });
  it('다른 노선 기둥: "4호선으로 이동하세요. 4호선 타는 곳의 기둥 QR을 찍으세요"', () => {
    const g = buildGuide(sign('SEO-101-A'), 'gangnam', SEED_SIGNS, 'ko')!;
    expect(resultVoice(g, 'ko', false)).toBe('4호선으로 이동하세요. 4호선 타는 곳의 기둥 QR을 찍으세요');
    expect(resultVoice(buildGuide(sign('SEO-101-A'), 'gangnam', SEED_SIGNS, 'fr')!, 'fr', false)).toBe('Allez à la Ligne 4. Scannez le QR du pilier sur le quai de la Ligne 4');
  });
  it('QR 없음: 중간(죽전)에서 끝나는 열차가 있으면 "청량리행 열차만 타세요" 하나로', () => {
    const g = buildGuide(loc(stationByKo('매교')!.id), 'gangnam', [], 'ko')!;
    expect(resultVoice(g, 'ko', true)).toBe('청량리행 열차만 타세요');
  });
  it('QR 없음: 행선지 구분이 없으면 "○○ 방면 열차"', () => {
    const g = buildGuide(loc(stationByKo('매교')!.id), stationByKo('수원시청')!.id, [], 'ko')!;
    expect(resultVoice(g, 'ko', true)).toBe('청량리 방면 열차');
  });
});
