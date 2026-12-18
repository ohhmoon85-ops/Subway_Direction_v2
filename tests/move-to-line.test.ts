/**
 * 기둥 QR의 노선에서는 탈 수 없을 때 (예: 시청 2호선 기둥에서 수원 방면 → 1호선을 타야 함):
 * 화살표·몇 번째 역 대신 "1호선으로 이동하세요 / 1호선 타는 곳의 기둥 QR을 찍으세요"만.
 * 하나도 빠짐없이 — 모든 시험 기둥 × 같은 지역의 모든 역을 전수 확인한다.
 */
import { describe, expect, it } from 'vitest';
import { SEED_SIGNS } from '@/data/seed-signs';
import { buildGuide } from '@/lib/guide-view';
import { moveInstruction, resultVoice, roJosa } from '@/lib/guide-text';
import { getNetwork, getStation, stationByKo } from '@/lib/network';

const sign = (id: string) => SEED_SIGNS.find((s) => s.id === id)!;

describe('사용자 사례: 시청 2호선 기둥 → 매교', () => {
  it('1호선으로 이동, 1호선 기둥 QR을 찍게 (화살표·몇 번째 역 없음)', () => {
    const g = buildGuide(sign('SC-201-A'), stationByKo('매교')!.id, SEED_SIGNS, 'ko')!;
    expect(g.legs[0].lineId).toBe('1');
    expect(g.legs[0].side).toBeUndefined();
    expect(moveInstruction(g, 'ko', false)).toEqual({ go: '1호선으로 이동하세요', scan: '1호선 타는 곳의 기둥 QR을 찍으세요' });
    expect(resultVoice(g, 'ko', false)).toBe('1호선으로 이동하세요. 1호선 타는 곳의 기둥 QR을 찍으세요');
  });
  it('1호선 기둥 QR을 다시 찍으면 화살표가 나온다', () => {
    const g = buildGuide(sign('SC-101-A'), stationByKo('매교')!.id, SEED_SIGNS, 'ko')!;
    expect(g.legs[0].side).toBeDefined();
    expect(moveInstruction(g, 'ko', false)).toBeNull();
  });
});

describe('모든 경우 전수: 기둥 노선과 첫 열차 노선이 다르면 반드시 이동 안내', () => {
  it('시험 기둥 전부 × 같은 지역 역 전부', () => {
    const stations = [...getNetwork().stations.values()];
    let moves = 0;
    let arrows = 0;
    for (const s of SEED_SIGNS) {
      const region = getStation(s.stationId)!.region;
      const signLines = new Set(s.mappings.map((m) => m.lineId));
      for (const st of stations) {
        if (st.region !== region) continue;
        const g = buildGuide(s, st.id, SEED_SIGNS, 'ko');
        if (!g || g.sameStation || g.legs.length === 0) continue;
        const move = moveInstruction(g, 'ko', false);
        const first = g.legs[0];
        if (!signLines.has(first.lineId)) {
          // 다른 노선을 타야 함 → 이동 안내 (화살표 없음)
          expect(move, `${s.id} → ${st.ko}`).not.toBeNull();
          expect(first.side, `${s.id} → ${st.ko}`).toBeUndefined();
          expect(move!.go, `${s.id} → ${st.ko}`).toContain(first.lineName);
          expect(move!.scan, `${s.id} → ${st.ko}`).toContain(first.lineName);
          moves++;
        } else {
          // 같은 노선(두 방향 기둥) → 반드시 화살표, 이동 안내 없음
          expect(first.side, `${s.id} → ${st.ko}`).toBeDefined();
          expect(move, `${s.id} → ${st.ko}`).toBeNull();
          arrows++;
        }
      }
    }
    // 두 경우가 모두 충분히 시험되었는지
    expect(moves).toBeGreaterThan(100);
    expect(arrows).toBeGreaterThan(100);
  });
});

describe('한국어 조사', () => {
  it('"으로/로"를 받침에 맞게', () => {
    expect(roJosa('1호선')).toBe('으로');
    expect(roJosa('수인분당선')).toBe('으로');
    expect(roJosa('공항철도')).toBe('로');
    expect(roJosa('김포골드라인')).toBe('으로');
    expect(roJosa('의정부경전철')).toBe('로'); // ㄹ 받침
  });
});
