'use client';
/**
 * [QR 찍기] — 승강장 기둥의 QR 표지를 찍어 표지 모드(왼쪽·오른쪽 안내)로 들어간다.
 *  - 브라우저에 QR 읽기 기능(BarcodeDetector)이 있으면 그것으로 읽는다 (안드로이드 크롬 등).
 *  - 없으면(아이폰 사파리 등) 카메라 화면을 캔버스에 그려 jsQR 로 직접 읽는다.
 *  - 카메라를 아예 열 수 없으면 휴대폰 기본 카메라 앱으로 찍으라고 안내한다 (기본 카메라도 QR을 읽어 이 사이트를 연다).
 * 이 사이트의 표지 주소(/s/…)만 연다. 다른 QR이면 열지 않는다.
 */
import { useEffect, useRef, useState } from 'react';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';
import { Icon } from './Icon';

type Detector = { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> };

function nativeDetector(): Detector | null {
  const C = (globalThis as any).BarcodeDetector;
  if (!C) return null;
  try {
    return new C({ formats: ['qr_code'] });
  } catch {
    return null;
  }
}

/** BarcodeDetector 대신 jsQR: 영상 한 장을 작게 줄여 캔버스에 그린 뒤 해독 (필요할 때만 불러온다) */
function jsqrDetector(): Detector {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let lib: typeof import('jsqr').default | null = null;
  return {
    async detect(video) {
      if (!ctx || !video.videoWidth) return [];
      lib ??= (await import('jsqr')).default;
      const scale = Math.min(1, 640 / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = lib(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
      return code ? [{ rawValue: code.data }] : [];
    },
  };
}

/** 이 사이트의 표지 주소면 같은 사이트 안의 경로를, 아니면 null */
export function signPathFromQr(raw: string, origin: string): string | null {
  try {
    const u = new URL(raw, origin);
    if (u.origin !== origin) return null;
    return /^\/s\/[^/]+$/.test(u.pathname) ? u.pathname + u.search : null;
  } catch {
    return null;
  }
}

/** 첫 화면: 큰 카메라 버튼 하나. 누르면 화면 안에서 바로 QR을 찍는다. */
export function QrCameraButton({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="camera-btn" onClick={() => setOpen(true)} aria-label={t(lang, 'scanQr')}>
        <Icon name="camera" size={64} stroke={1.6} />
      </button>
      <p className="camera-cap">{t(lang, 'scanCta')}</p>
      {open && <QrScanner lang={lang} onClose={() => setOpen(false)} />}
    </>
  );
}

/** 큰 "QR 찍기" 버튼 하나 (설명 없이). 환승역 도착 화면에서 쓴다. */
export function QrScanButton({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn primary block qr-big" onClick={() => setOpen(true)}>
        <Icon name="camera" size={26} /> {t(lang, 'scanQr')}
      </button>
      {open && <QrScanner lang={lang} onClose={() => setOpen(false)} />}
    </>
  );
}

export function QrScanBox({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card scan-box col" style={{ gap: 12 }}>
      <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
        <span className="scan-icon" aria-hidden>
          <Icon name="qr" size={22} />
        </span>
        <p style={{ fontWeight: 600 }}>{t(lang, 'scanBoxTitle')}</p>
      </div>
      <button className="btn block" onClick={() => setOpen(true)}>
        <Icon name="qr" size={18} /> {t(lang, 'scanQr')}
      </button>
      {open && <QrScanner lang={lang} onClose={() => setOpen(false)} />}
    </section>
  );
}

function QrScanner({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'starting' | 'scanning' | 'nocamera' | 'notours'>('starting');

  useEffect(() => {
    const detector = nativeDetector() ?? jsqrDetector();
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('nocamera');
      return;
    }
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (!alive || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        setState('scanning');
        const tick = async () => {
          if (!alive || !video.current) return;
          try {
            const codes = await detector.detect(video.current);
            for (const c of codes) {
              const path = signPathFromQr(c.rawValue, location.origin);
              if (path) {
                alive = false;
                location.href = path;
                return;
              }
              setState('notours');
            }
          } catch {
            /* 다음 프레임에서 다시 */
          }
          timer = setTimeout(tick, 250);
        };
        tick();
      } catch {
        if (alive) setState('nocamera');
      }
    })();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  return (
    <div className="scanner" role="dialog" aria-modal="true" aria-label={t(lang, 'scanQr')}>
      <div className="row between">
        <strong>{t(lang, 'scanQr')}</strong>
        <button className="scanner-close" onClick={onClose} aria-label={t(lang, 'close')}>
          <Icon name="close" size={22} />
        </button>
      </div>
      {state === 'nocamera' ? (
        <div className="note" style={{ marginTop: 'auto', marginBottom: 'auto' }}>
          <Icon name="info" size={18} /> {t(lang, 'scanNoCamera')}
        </div>
      ) : (
        <>
          <div className="scanner-view">
            <video ref={video} playsInline muted />
            <span className="scanner-frame" aria-hidden />
          </div>
          <p className="center">{state === 'notours' ? t(lang, 'scanNotOurs') : t(lang, 'scanHint')}</p>
        </>
      )}
    </div>
  );
}
