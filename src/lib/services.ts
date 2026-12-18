/**
 * "○○행 열차만 타세요" — 잘못 타서 다른 곳으로 가지 않게.
 *  - 1호선: 갈래(인천·병점·서동탄·천안·신창)와 북쪽 행선지(광운대·의정부·양주·동두천·소요산·연천)를 계통표로 (line1ServiceHint)
 *  - 그 밖의 모든 노선:
 *      ① 갈래: 노선 데이터로 자동 계산 (5호선 마천/하남검단산, 경의중앙선 서울역/문산·용문, 경춘선 광운대/청량리 …)
 *      ② 중간에서 끝나는 열차: SHORT_TURNS 의 행선지 (4호선 사당·금정·안산, 7호선 도봉산·온수 …)
 *    탈 방향에서 목적지 앞에서 끝나는 행선지가 있을 때만, 목적지까지 가는 행선지를 알려 준다.
 * 이 밖에 1호선 급행 주의 안내 (line1LocalOnly).
 */
import { LINE1_SERVICES, SHORT_TURNS } from '@/data/network-data';
import { getLine, getStation, isShuttleSegment, neighbors, segmentOf, stationByKo } from './network';

const id = (ko: string) => {
  const st = stationByKo(ko);
  if (!st) throw new Error(`services: unknown station ${ko}`);
  return st.id;
};

let prepared: {
  trunk: string[];
  north: string[];
  south: { terminal: string; stations: Set<string> }[];
  express: Set<string>;
  metro: Set<string>;
} | null = null;

function prep() {
  if (prepared) return prepared;
  prepared = {
    trunk: LINE1_SERVICES.trunk.map(id),
    north: LINE1_SERVICES.northTerminals.map(id),
    south: LINE1_SERVICES.southPatterns.map((p) => ({ terminal: id(p.terminal), stations: new Set(p.stations.map(id)) })),
    express: new Set(LINE1_SERVICES.expressStops.map(id)),
    metro: new Set(LINE1_SERVICES.metroSection.map(id)),
  };
  return prepared;
}

/** 1호선 경로상 "깊이" — 연천 0에서 남쪽으로 커진다. */
function depth(st: string): number {
  const p = prep();
  const t = p.trunk.indexOf(st);
  if (t >= 0) return t;
  const base = p.trunk.length - 1;
  // 남쪽 갈래: 가장 긴 계통 안의 순서
  for (const pat of p.south) {
    const arr = [...pat.stations];
    const i = arr.indexOf(st);
    if (i >= 0) return base + 1 + i;
  }
  return base;
}

/**
 * 탈 열차의 행선지 제한. 모든 열차가 가면 null.
 * board → next 방향으로 타서 alight 에서 내리는 1호선 구간.
 */
export function line1ServiceHint(board: string, next: string, alight: string): string[] | null {
  const p = prep();
  const southbound = depth(next) > depth(board);
  if (southbound) {
    if (p.trunk.includes(alight)) return null;
    const relevant = p.trunk.includes(board) ? p.south : p.south.filter((s) => s.stations.has(board));
    const valid = relevant.filter((s) => s.stations.has(alight));
    if (valid.length === 0 || valid.length === relevant.length) return null;
    return valid.map((s) => s.terminal);
  }
  const a = p.trunk.indexOf(alight);
  if (a < 0) return null;
  const valid = p.north.filter((t) => p.trunk.indexOf(t) <= a);
  if (valid.length === p.north.length) return null;
  return valid;
}

/** 목적지가 급행 미정차일 수 있는 코레일 구간이면 true → "일반 열차를 타세요" */
export function line1LocalOnly(stations: string[], alight: string): boolean {
  const p = prep();
  const usesKorail = stations.some((s) => !p.metro.has(s));
  return usesKorail && !p.express.has(alight) && !p.metro.has(alight);
}

// ── 모든 노선: 갈래 + 중간 종착 ─────────────────────────────

/** board → next 방향으로 갈 수 있는 끝 역마다 그 끝까지의 역 순서 (terminalsToward 와 같은 규칙) */
function forwardPaths(lineId: string, board: string, next: string): string[][] {
  const first = segmentOf(lineId, board, next);
  if (!first || first.kind !== 'line') return []; // 순환(2호선)·한 방향 순환(6호선 응암)은 행선지 구분 안 함
  const startShuttle = isShuttleSegment(first.name);
  const out: string[][] = [];
  const walk = (path: string[]) => {
    const cur = path[path.length - 1];
    const nb = neighbors(lineId, cur).filter((n) => {
      if (path.includes(n)) return false;
      const seg = segmentOf(lineId, cur, n)!;
      return seg.kind === 'line' && (startShuttle || !isShuttleSegment(seg.name));
    });
    if (nb.length === 0) out.push(path);
    else for (const n of nb) walk([...path, n]);
  };
  walk([board, next]);
  return out;
}

/**
 * 탈 열차의 행선지 제한 (1호선 외 모든 노선). 어느 열차를 타도 목적지에 가면 null.
 * 돌려주는 값: 목적지까지 가는 행선지 역 ID (가까운 순)
 */
export function serviceHint(lineId: string, board: string, next: string, alight: string): string[] | null {
  if (lineId === '1') return line1ServiceHint(board, next, alight);
  const paths = forwardPaths(lineId, board, next);
  if (paths.length === 0) return null;
  const key = getLine(lineId)?.key ?? lineId;
  const shortTurns = (SHORT_TURNS[key] ?? [])
    .map((ko) => getStation(ko) ?? stationByKo(ko, getLine(lineId)?.region))
    .filter((st): st is NonNullable<typeof st> => !!st && st.lines.includes(lineId))
    .map((st) => st.id);
  // 이 방향 열차의 행선지 후보: 각 갈래의 끝 + 경로 위의 중간 종착역
  const candidates = new Set<string>(paths.map((p) => p[p.length - 1]));
  for (const id of shortTurns) if (paths.some((p) => p.indexOf(id) > 0)) candidates.add(id);
  const reaches = (c: string) => paths.some((p) => p.includes(alight) && p.indexOf(c) >= p.indexOf(alight));
  const valid = [...candidates].filter(reaches);
  if (valid.length === 0 || valid.length === candidates.size) return null;
  // 가까운 행선지부터
  const order = (c: string) => Math.min(...paths.filter((p) => p.includes(c)).map((p) => p.indexOf(c)));
  return valid.sort((a, b) => order(a) - order(b));
}
