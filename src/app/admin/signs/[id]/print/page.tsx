import QRCode from 'qrcode';
import { notFound } from 'next/navigation';
import { requirePageUser } from '@/lib/admin-api';
import { getStation } from '@/lib/network';
import { baseUrl, signUrl } from '@/lib/qr-sign';
import { getStore } from '@/lib/store';
import { PrintButton } from './PrintButton';

/**
 * 인쇄용 기둥·벽 QR 표지 — 세로로 긴 주황 띠 (사용자 제공 예시 양식).
 *  위: 좌우 화살표가 달린 열차 아이콘 / 가운데: "방향 알리미 · Train Direction" / 아래: QR
 *  계단·에스컬레이터를 내려오면 정면에 보이도록 기둥·벽에 붙인다 (기둥 노선도 판 자리).
 *  크기: 가로 80mm × 세로 290mm — A4 세로 용지에 인쇄해 잘라 쓴다. 크기를 바꾸려면 아래 W·H 만 고친다.
 *  QR 아래 작은 글씨의 표지 번호는 붙이는 사람이 어느 기둥 QR인지 구분하기 위한 것.
 */
const W = 80; // mm
const H = 290; // mm

/** 좌우 화살표가 달린 열차 정면 아이콘 (흰색 선·면) */
function TrainIcon() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden>
      <rect x="4" y="4" width="112" height="112" rx="10" fill="none" stroke="#fff" strokeWidth="6" />
      {/* 좌우 화살표 */}
      <path d="M14 60 30 48v24Z" fill="#fff" />
      <path d="M106 60 90 48v24Z" fill="#fff" />
      {/* 열차 정면 */}
      <rect x="38" y="24" width="44" height="52" rx="12" fill="#fff" />
      <rect x="45" y="31" width="30" height="18" rx="3" fill="#ff6b00" />
      <circle cx="49" cy="64" r="3.6" fill="#ff6b00" />
      <circle cx="71" cy="64" r="3.6" fill="#ff6b00" />
      <path d="M46 76 38 92M74 76l8 16" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser(['operator', 'field']);
  const { id } = await params;
  const sign = await getStore().getSign(decodeURIComponent(id));
  if (!sign) notFound();
  const url = signUrl(baseUrl(), sign.id, sign.keyVersion);
  const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'Q', margin: 0 });
  const st = getStation(sign.stationId)!;

  return (
    <div className="col">
      <style>{`
        @page { size: A4 portrait; margin: 0; }
        .strip {
          width: ${W}mm; height: ${H}mm; margin: 0 auto; background: #ff6b00; color: #fff;
          display: flex; flex-direction: column; align-items: center; box-sizing: border-box;
          padding: ${W * 0.11}mm ${W * 0.08}mm ${W * 0.09}mm; overflow: hidden;
          font-family: 'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif;
        }
        .strip-icon { width: ${W * 0.84}mm; height: ${W * 0.84}mm; }
        .strip-icon svg { width: 100%; height: 100%; display: block; }
        .strip-title { margin-top: auto; text-align: center; }
        .strip-title b { display: block; font-size: ${W * 0.37}pt; font-weight: 900; letter-spacing: -0.02em; line-height: 1.15; }
        .strip-title span { display: block; font-size: ${W * 0.21}pt; font-weight: 700; margin-top: 1mm; }
        .strip-qr { margin-top: auto; width: ${W * 0.84}mm; background: #fff; border-radius: 3mm; padding: ${W * 0.06}mm; box-sizing: border-box; }
        .strip-qr svg { width: 100%; height: auto; display: block; }
        .strip-id { margin-top: 2mm; font-size: 6.5pt; font-weight: 600; opacity: 0.85; text-align: center; line-height: 1.3; }
        @media print {
          html, body { background: #fff !important; }
          .wrap { max-width: none !important; padding: 0 !important; margin: 0 !important; }
          header, .no-print { display: none !important; }
          .strip { margin-top: ${(297 - H) / 2}mm; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
      <div className="no-print row between">
        <h1>표지 인쇄 · {sign.id}</h1>
        <PrintButton />
      </div>
      <p className="no-print muted small">
        가로 {W}mm × 세로 {H}mm · 인쇄 창에서 용지 A4 세로, 배율 100%(실제 크기), 여백 없음, <b>배경 그래픽 켜기</b>를 고른 뒤 잘라서 붙이세요.
      </p>
      <p className="no-print muted small">
        붙이는 곳: {st.ko.endsWith('역') ? st.ko : `${st.ko}역`} · {sign.spot.ko} — 계단·에스컬레이터를 내려오면 정면에 보이게
      </p>
      {sign.status === 'pending' && <p className="pill-warn no-print">아직 승인 전입니다. 승인 후 인쇄·부착하세요.</p>}

      <div className="strip">
        <div className="strip-icon">
          <TrainIcon />
        </div>
        <div className="strip-title">
          <b>방향 알리미</b>
          <span>Train Direction</span>
        </div>
        <div className="strip-qr" dangerouslySetInnerHTML={{ __html: svg }} />
        {/* 붙이는 사람이 어느 기둥 QR인지 구분하는 번호 */}
        <div className="strip-id">{sign.id}</div>
      </div>
    </div>
  );
}
