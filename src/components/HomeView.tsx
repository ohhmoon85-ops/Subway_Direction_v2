'use client';
/**
 * 첫 화면(S0) — QR을 안 찍고 사이트를 열었을 때만.
 * 휴대폰 언어 하나로만 보여 준다 (여러 언어를 나란히 쓰지 않음). 언어는 오른쪽 위 지구본으로.
 */
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';
import { Icon, LineBadge } from './Icon';
import { LangPicker, useUserLang } from './LangPicker';
import { LocationKeeper } from './LocationKeeper';
import { QrCameraButton } from './QrScan';

export interface DemoSign {
  id: string;
  href: string;
  station: Record<Lang, string>;
  stationKo: string;
  spot: Record<Lang, string>;
  num: string;
  color: string;
}

export function HomeView({
  initialLang,
  demos,
  demoError,
  regionLine,
}: {
  initialLang: Lang;
  demos: DemoSign[] | null;
  demoError: boolean;
  /** "서울·수도권 · 부산 · 대구 · 광주 · 대전" (언어별, 서버에서 만들어 내려줌) */
  regionLine: Record<Lang, string>;
}) {
  const [lang, setLang] = useUserLang(initialLang);
  const T = (k: Parameters<typeof t>[1], v?: Record<string, string | number>) => t(lang, k, v);

  return (
    <main className="wrap" lang={lang}>
      <div className="topbar">
        <span className="brand grow">
          <span className="brand-mark" aria-hidden>
            <i />
            <i />
          </span>
          {T('appName')}
        </span>
        <LangPicker lang={lang} onChange={setLang} />
      </div>

      {/* 첫 화면은 카메라 하나: 기둥의 QR을 찍으면 그 역·기둥으로 바로 들어간다 */}
      <section className="camera-home">
        <QrCameraButton lang={lang} />
      </section>

      {/* 위치는 조용히 저장만 하고 다른 화면으로 넘기지 않는다 */}
      <LocationKeeper autoStart={false} />

      {demoError && (
        <div className="note warn">
          <Icon name="alert" size={18} /> {T('configError')}
        </div>
      )}
      {demos && demos.length > 0 && (
        <details className="col" style={{ gap: 8 }}>
          <summary className="section-label" style={{ cursor: 'pointer' }}>
            {T('demoTitle')}
          </summary>
          <ul className="list">
            {demos.map((s) => (
              <li key={s.id}>
                <a className="list-btn" href={s.href}>
                  <span className="badges">
                    <LineBadge num={s.num} color={s.color} size="sm" />
                  </span>
                  <span className="grow">
                    <span className="title">{s.station[lang]}</span>
                    <span className="sub">
                      {lang !== 'ko' ? `${s.stationKo} · ` : ''}
                      {s.spot[lang]}
                    </span>
                  </span>
                  <Icon name="chevron" size={18} />
                </a>
              </li>
            ))}
          </ul>
          <p className="muted small" style={{ padding: '0 4px' }}>
            {T('demoNote')}
          </p>
        </details>
      )}

      <footer className="foot">
        <a href="/go?pick=line" style={{ textDecoration: 'none' }}>
          {T('noQrLink')}
        </a>
      </footer>
    </main>
  );
}
