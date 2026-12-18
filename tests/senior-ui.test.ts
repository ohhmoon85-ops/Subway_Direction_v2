/**
 * 50대 이상도 헷갈리지 않게:
 *  - "내선순환/외선순환(시계·반시계 방향)" 같은 말을 쓰지 않고 "○○ 방면"으로
 *  - 환승역마다 기둥 QR을 다시 찍는 흐름 (매교 → 수원 환승 → 1호선)
 */
import { describe, expect, it } from 'vitest';
import { SEED_SIGNS } from '@/data/seed-signs';
import { buildGuide } from '@/lib/guide-view';
import { guideSentence, resultVoice, towardsText, trainText, transferVoice } from '@/lib/guide-text';
import { t } from '@/lib/i18n';
import { stationByKo } from '@/lib/network';
import { LANGS } from '@/lib/types';

const sign = (id: string) => SEED_SIGNS.find((s) => s.id === id)!;

describe('순환선 용어 없음', () => {
  it('2호선 시청 → 충정로: 모든 언어에서 내선·외선 표현이 나오지 않는다', () => {
    for (const lang of LANGS) {
      const g = buildGuide(sign('SC-201-A'), stationByKo('충정로')!.id, SEED_SIGNS, lang)!;
      expect(g.legs[0].loopDir).toBeDefined(); // 순환 구간인데도
      const texts = [towardsText(g.legs[0], lang), trainText(g.legs[0], lang), guideSentence(g, lang, false), resultVoice(g, lang, true)];
      for (const s of texts) {
        expect(s, `${lang}: ${s}`).not.toContain(t(lang, 'inner'));
        expect(s, `${lang}: ${s}`).not.toContain(t(lang, 'outer'));
      }
    }
    const ko = buildGuide(sign('SC-201-A'), stationByKo('충정로')!.id, SEED_SIGNS, 'ko')!;
    expect(towardsText(ko.legs[0], 'ko')).toBe('충정로 방면');
  });
});

describe('환승역마다 QR을 다시 찍는 흐름: 매교 → 수원(1호선 환승) → 병점', () => {
  it('매교 기둥: 오른쪽, 다음 역 수원에서 내려 1호선으로', () => {
    const g = buildGuide(sign('MG-SB01-A'), stationByKo('병점')!.id, SEED_SIGNS, 'ko')!;
    expect(g.legs[0].side).toBe('right');
    expect(g.legs[0].stops).toBe(1);
    expect(g.legs[0].stations.at(-1)!.ko).toBe('수원');
    expect(g.legs[1].lineName).toBe('1호선');
    expect(resultVoice(g, 'ko', false)).toBe('오른쪽으로 가세요');
    expect(transferVoice(g, 0, 'ko')).toBe('환승하세요. 1호선 서동탄, 신창 방면');
  });

  it('수원 1호선 기둥에서 다시 찍으면: 같은 목적지로 오른쪽, 2번째 역 병점', () => {
    const g = buildGuide(sign('SW-101-A'), stationByKo('병점')!.id, SEED_SIGNS, 'ko')!;
    expect(g.legs).toHaveLength(1);
    expect(g.legs[0].side).toBe('right');
    expect(g.legs[0].stops).toBe(2);
    expect(g.legs[0].stations.at(-1)!.ko).toBe('병점');
  });

  it('수원 1호선 기둥에서 서울 쪽(영등포)이면 왼쪽', () => {
    const g = buildGuide(sign('SW-101-A'), stationByKo('영등포')!.id, SEED_SIGNS, 'ko')!;
    expect(g.legs[0].side).toBe('left');
  });
});

describe('1호선 행선지 구분 (서동탄행·신창행)', () => {
  it('수원 1호선 기둥 → 서동탄: "서동탄행 열차만"', () => {
    const g = buildGuide(sign('SW-101-A'), stationByKo('서동탄')!.id, SEED_SIGNS, 'ko')!;
    expect(g.legs[0].side).toBe('right');
    expect(g.legs[0].serviceHint?.map((s) => s.ko)).toEqual(['서동탄']);
    expect(resultVoice(g, 'ko', false)).toBe('오른쪽으로 가세요. 서동탄행 열차만 타세요');
  });
  it('수원 1호선 기둥 → 병점: 갈라지기 전이라 행선지 구분 없음', () => {
    const g = buildGuide(sign('SW-101-A'), stationByKo('병점')!.id, SEED_SIGNS, 'ko')!;
    expect(g.legs[0].serviceHint).toBeUndefined();
  });
});
