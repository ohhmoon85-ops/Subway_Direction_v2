/**
 * "○○행 열차만 타세요" — 1호선만이 아니라 행선지가 갈리는 모든 노선.
 *  ① 갈래: 5호선 마천/하남검단산, 경의중앙선, 경춘선 …  (노선 데이터로 자동)
 *  ② 중간에서 끝나는 열차: 4호선 사당·금정·안산·불암산, 7호선 도봉산·온수 …  (SHORT_TURNS)
 */
import { describe, expect, it } from 'vitest';
import { SHORT_TURNS } from '@/data/network-data';
import { buildGuide } from '@/lib/guide-view';
import { getNetwork, stationByKo } from '@/lib/network';
import type { Sign } from '@/lib/types';

const loc = (ko: string, region = '수도권'): Sign => ({
  id: 'LOCATION', stationId: stationByKo(ko, region)!.id, spot: { ko: '' }, mode: 'platform', mappings: [], status: 'active',
  keyVersion: 0, createdBy: '', createdAt: '', updatedAt: '', version: 0,
});
/** 첫 구간의 "○○행만" (없으면 null) */
const hint = (from: string, to: string, region = '수도권') => {
  const g = buildGuide(loc(from, region), stationByKo(to, region)!.id, [], 'ko')!;
  return g.legs[0].serviceHint?.map((s) => s.ko) ?? null;
};

describe('갈래가 나뉘는 노선', () => {
  it('5호선: 마천 갈래와 하남검단산 갈래', () => {
    expect(hint('광화문', '마천')).toEqual(['마천']);
    expect(hint('광화문', '둔촌동')).toEqual(['마천']);
    expect(hint('광화문', '하남검단산')).toEqual(['하남검단산']);
    expect(hint('광화문', '강동')).toBeNull(); // 갈라지기 전
  });
});

describe('중간에서 끝나는 열차', () => {
  it('4호선 남쪽: 목적지 앞에서 끝나는 사당·금정행은 빼고 알려 준다', () => {
    expect(hint('서울역', '상록수')).toEqual(['안산', '오이도']);
    expect(hint('서울역', '범계')).toEqual(['금정', '안산', '오이도']);
    expect(hint('서울역', '오이도')).toEqual(['오이도']);
  });
  it('4호선 북쪽: 불암산(옛 당고개)에서 끝나는 열차가 있으니 진접은 "진접행만"', () => {
    expect(hint('서울역', '진접')).toEqual(['진접']);
    expect(hint('서울역', '노원')).toBeNull(); // 어느 열차든 노원까지 간다
  });
  it('7호선: 도봉산·온수에서 끝나는 열차', () => {
    expect(hint('고속터미널', '장암')).toEqual(['장암']);
    expect(hint('고속터미널', '부평구청')).toEqual(['석남']);
    expect(hint('고속터미널', '수락산')).toBeNull();
  });
  it('경의중앙선: 문산·용문까지 가는 열차 (임진강·지평은 일부)', () => {
    expect(hint('용산', '문산')).toEqual(['문산', '임진강']);
    expect(hint('용산', '용문')).toEqual(['용문', '지평']);
  });
  it('경춘선: 상봉·평내호평에서 끝나는 열차가 있으니 춘천은 "춘천행만"', () => {
    expect(hint('청량리', '춘천')).toEqual(['춘천']);
  });
  it('1호선은 기존 계통표 그대로', () => {
    expect(hint('서울역', '서동탄')).toEqual(['서동탄']);
    expect(hint('서울역', '인천')).toEqual(['인천']);
    expect(hint('시청', '소요산')).toEqual(['소요산', '연천']);
  });
  it('순환선(2호선)과 갈래 없는 노선은 구분하지 않는다', () => {
    expect(hint('교대', '잠실')).toBeNull();
  });
});

describe('상황에 따라: 모든 열차가 서는 역이면 표시하지 않는다', () => {
  it('수도권: 수원 → 병점(서동탄·신창행 모두 섬), 서울역 → 노원, 용산 → 일산 앞', () => {
    expect(hint('수원', '병점')).toBeNull();
    expect(hint('서울역', '노원')).toBeNull();
    expect(hint('광화문', '강동')).toBeNull();
    expect(hint('왕십리', '오리')).toBeNull();
  });
});

describe('부산·대구·광주·대전', () => {
  it('부산 2호선: 호포에서 끝나는 열차가 있으니 양산은 "양산행만", 호포까지는 표시 없음', () => {
    expect(hint('서면', '양산', '부산권')).toEqual(['양산']);
    expect(hint('서면', '호포', '부산권')).toBeNull();
  });
  it('부산 1호선: 신평 너머 다대포해수욕장', () => {
    expect(hint('서면', '다대포해수욕장', '부산권')).toEqual(['다대포해수욕장']);
    expect(hint('서면', '신평', '부산권')).toBeNull();
  });
  it('동해선: 일광 너머 태화강', () => {
    expect(hint('부전', '태화강', '부산권')).toEqual(['태화강']);
    expect(hint('부전', '일광', '부산권')).toBeNull();
  });
  it('대구 1호선: 안심 너머 하양', () => {
    expect(hint('반월당', '하양', '대구권')).toEqual(['하양']);
    expect(hint('반월당', '안심', '대구권')).toBeNull();
  });
  it('광주·대전: 끝에서 끝까지 운행 — 표시 없음', () => {
    expect(hint('문화전당', '평동', '광주')).toBeNull();
    expect(hint('중앙로', '반석', '대전')).toBeNull();
  });
});

describe('행선지 표 검사', () => {
  it('SHORT_TURNS 의 역 이름이 모두 그 노선의 역이다 (역 이름이 바뀌면 여기서 걸린다)', () => {
    const net = getNetwork();
    for (const [key, names] of Object.entries(SHORT_TURNS)) {
      const line = [...net.lines.values()].find((l) => l.key === key);
      expect(line, key).toBeDefined();
      for (const ko of names) {
        const st = stationByKo(ko, line!.region);
        expect(st && st.lines.includes(line!.id), `${key} ${ko}`).toBe(true);
      }
    }
  });
});
