/**
 * 결과 화면의 문장 (화면 낭독·소리 안내·큰 카드 문구). 화면 컴포넌트와 분리해 시험할 수 있게 둔다.
 */
import type { GuideView, LegView } from './guide-view';
import { joinNames, roJosa, t, withStation } from './i18n';

export { roJosa };
import type { Lang } from './types';

/** "○○ 방면". 순환선(2호선)은 헷갈리는 내선·외선 대신 그 구간에서 내릴 역 방면으로 */
export function towardsText(leg: LegView, lang: Lang): string {
  if (leg.loopDir) return t(lang, 'towards', { names: leg.stations.at(-1)!.name });
  if (leg.terminals.length === 0) return '';
  return t(lang, 'towards', { names: joinNames(lang, leg.terminals.slice(0, 3).map((s) => s.name)) });
}

export function trainText(leg: LegView, lang: Lang): string {
  if (leg.loopDir) return t(lang, 'trainTowards', { names: leg.stations.at(-1)!.name });
  return t(lang, 'trainTowards', { names: joinNames(lang, leg.terminals.slice(0, 2).map((s) => s.name)) });
}

/**
 * 화면 낭독·소리 안내에 쓰는 한 문장.
 *  - 기둥 QR(좌우를 아는 경우): "표지를 마주 보고 왼쪽, 2번째 역, 종로3가입니다."
 *  - 기둥 QR인데 다른 노선 승강장: "이 승강장이 아닙니다. 4호선 사당 방면 승강장으로 이동하세요."
 *  - 내 위치·노선 고르기: "잠실 방면 열차. 6번째 역에서 내리세요. 잠실."
 */
export function guideSentence(g: GuideView, lang: Lang, locationMode: boolean): string {
  const first = g.legs[0];
  const alight = first?.stations.at(-1);
  if (g.sameStation) return t(lang, 'sameStation', { station: withStation(lang, g.dest.name) });
  if (!first || !alight) return t(lang, 'noRoute');
  const nth = t(lang, 'nth', { n: first.stops });
  // 환승이 있으면 첫 구간에서 내리는 역은 환승역 — 목적지로 오해하지 않게 갈아탈 노선과 최종 도착역을 붙인다
  const then = transferTail(g, lang);
  if (first.side) return t(lang, 'sentence', { side: t(lang, first.side), nth, station: alight.name }) + then;
  const move = moveInstruction(g, lang, locationMode);
  if (move) return joinSentences(move.go, move.scan);
  return `${trainText(first, lang)}. ${t(lang, 'getOffNth', { nth })}. ${alight.name}.${then}`;
}

/** " 정자에서 신분당선으로 갈아타세요. 최종 도착: 강남역." (환승 없으면 빈 문자열) */
export function transferTail(g: GuideView, lang: Lang): string {
  const next = g.legs[1];
  if (!next) return '';
  const at = g.legs[0].stations.at(-1)!;
  return ` ${t(lang, 'transferAt', { station: at.name, line: next.lineName })}. ${t(lang, 'finalDestBig', { station: withStation(lang, g.dest.name) })}.`;
}


/** 앞 문장이 문장부호로 끝나지 않으면 마침표를 넣어 잇는다 */
function joinSentences(...parts: string[]): string {
  return parts.filter(Boolean).reduce((a, b) => (a ? `${a}${/[.!?。！？]$/.test(a) ? ' ' : '. '}${b}` : b), '');
}

/**
 * 기둥 QR의 노선(또는 승강장)에서는 탈 수 없을 때: 화살표 대신 "○호선으로 이동하세요" + "그곳 기둥 QR을 찍으세요".
 * 이동한 곳에서 QR을 찍으면 입력했던 목적지로 바로 좌·우를 안내한다. 해당 없으면 null.
 */
export function moveInstruction(g: GuideView, lang: Lang, locationMode: boolean): { go: string; scan: string } | null {
  const first = g.legs[0];
  if (locationMode || !first || first.side || g.sameStation) return null;
  if (g.moveToLine) {
    const line = g.moveToLine.name;
    return { go: t(lang, 'moveToLineGo', { line, ro: roJosa(line) }), scan: t(lang, 'scanThereLine', { line }) };
  }
  if (g.oppositePlatform) return { go: t(lang, 'moveOpposite'), scan: t(lang, 'scanThereOpposite') };
  return null;
}

/**
 * 결과가 나왔을 때 소리로 읽는 핵심 한마디. (화면 낭독용 긴 문장은 guideSentence)
 *  - 기둥 QR, 이 승강장에서 탐: "왼쪽으로 가세요"
 *  - 기둥 QR, 다른 승강장: "이 승강장이 아닙니다. 4호선 사당 방면 승강장으로 이동하세요" / "반대편 … 승강장으로 건너가세요"
 *  - QR 없음(내 위치·노선 고르기): "청량리 방면 열차"
 */
export function resultVoice(g: GuideView, lang: Lang, locationMode: boolean): string {
  const first = g.legs[0];
  if (g.sameStation) return t(lang, 'sameStation', { station: withStation(lang, g.dest.name) });
  if (!first) return t(lang, 'noRoute');
  // 1호선처럼 행선지가 갈리면 "서동탄행 열차만 타세요"까지 (핵심)
  const onlyText = first.serviceHint?.length ? t(lang, 'onlyTrains', { names: joinNames(lang, first.serviceHint.map((s) => s.name)) }) : '';
  // 두 문장 사이에 쉼: 앞 문장이 문장부호로 끝나지 않으면 마침표를 넣는다 ("오른쪽으로 가세요. 서동탄행…")
  const plus = (base: string) => (onlyText ? `${base}${/[.!?。！？]$/.test(base) ? ' ' : '. '}${onlyText}` : base);
  if (first.side) return plus(t(lang, first.side === 'left' ? 'voiceLeft' : 'voiceRight'));
  const move = moveInstruction(g, lang, locationMode);
  if (move) return joinSentences(move.go, move.scan);
  // QR 없음: 행선지가 갈리면 "○○행 열차만 타세요" 하나로 (방면과 같은 말을 두 번 하지 않게)
  return onlyText || trainText(first, lang);
}

/**
 * 탑승 중 환승역에 도착했을 때 읽는 짧은 문장 — 핵심만: 어디서, 무슨 노선, 어느 방면.
 * 예: "환승하세요. 신분당선 신사 방면"
 * legIdx: 방금 끝난 구간 번호. 다음 구간이 없으면(최종 도착) 빈 문자열.
 */
export function transferVoice(g: GuideView, legIdx: number, lang: Lang): string {
  const next = g.legs[legIdx + 1];
  if (!next) return '';
  const at = g.legs[legIdx].stations.at(-1)!;
  const dir = towardsText(next, lang).replace(/\s*[(（][^)）]*[)）]/g, '');
  return t(lang, 'transferVoice', { station: at.name, line: next.lineName, dir });
}
