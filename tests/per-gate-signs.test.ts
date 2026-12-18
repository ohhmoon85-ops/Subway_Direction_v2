/**
 * 같은 역이라도 개찰구(기둥)마다 마주 보는 방향이 달라 좌우가 뒤바뀐다 — 매교역.
 * 왼쪽·오른쪽은 역이 아니라 QR(기둥의 한 면)마다 등록되므로, 같은 목적지라도 찍은 QR에 따라 화살표가 반대가 된다.
 */
import { describe, expect, it } from 'vitest';
import { SEED_SIGNS } from '@/data/seed-signs';
import { buildGuide } from '@/lib/guide-view';
import { resultVoice } from '@/lib/guide-text';
import { stationByKo } from '@/lib/network';

const sign = (id: string) => SEED_SIGNS.find((s) => s.id === id)!;
const side = (signId: string, dest: string) => buildGuide(sign(signId), stationByKo(dest)!.id, SEED_SIGNS, 'ko')!.legs[0].side;

describe('매교역: 개찰구 A·B는 좌우가 반대', () => {
  it('두 QR 모두 같은 매교역·수인분당선, 다음 역(수원·수원시청)도 같다', () => {
    const a = sign('MG-SB01-A');
    const b = sign('MG-SB01-B');
    expect(a.stationId).toBe(b.stationId);
    expect(new Set(a.mappings.map((m) => m.nextStationId))).toEqual(new Set(b.mappings.map((m) => m.nextStationId)));
  });

  it('수원 방면(수원·병점·인천): A는 오른쪽, B는 왼쪽', () => {
    for (const dest of ['수원', '병점', '인천']) {
      expect(side('MG-SB01-A', dest), dest).toBe('right');
      expect(side('MG-SB01-B', dest), dest).toBe('left');
    }
  });

  it('왕십리 방면(수원시청·정자·선릉): A는 왼쪽, B는 오른쪽', () => {
    for (const dest of ['수원시청', '정자', '선릉']) {
      expect(side('MG-SB01-A', dest), dest).toBe('left');
      expect(side('MG-SB01-B', dest), dest).toBe('right');
    }
  });

  it('음성도 QR에 따라 반대', () => {
    const a = buildGuide(sign('MG-SB01-A'), stationByKo('수원')!.id, SEED_SIGNS, 'ko')!;
    const b = buildGuide(sign('MG-SB01-B'), stationByKo('수원')!.id, SEED_SIGNS, 'ko')!;
    expect(resultVoice(a, 'ko', false)).toBe('오른쪽으로 가세요');
    expect(resultVoice(b, 'ko', false)).toBe('왼쪽으로 가세요');
  });
});
