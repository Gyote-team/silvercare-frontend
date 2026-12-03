"use client";

import Link from "next/link";
import { ReactNode, useState } from "react";
import { SocialButtons } from "@/components/SocialButtons";
import type { AuthConfig } from "@/lib/api";

type AuthActionsProps = {
  config: AuthConfig | null;
  offline: boolean;
  busy: boolean;
  onBusy: () => void;
  extra?: ReactNode;
};

export function AuthActions({
  config,
  offline,
  busy,
  onBusy,
  extra
}: AuthActionsProps) {
  const [soon, setSoon] = useState("");

  return (
    <section className="auth-actions">
      {extra}
      {offline ? (
        <p className="warn">
          서버에 연결하지 못했습니다. 잠시 후 새로고침해 주세요.
        </p>
      ) : null}
      {!offline && config && !config.kakaoReady && !config.naverReady && !config.googleReady ? (
        <p className="warn">
          현재 이용할 수 있는 로그인 수단이 없습니다. 잠시 후 다시 시도해 주세요.
        </p>
      ) : null}
      {soon ? <p className="msg">{soon}</p> : null}
      <SocialButtons
        kakaoReady={Boolean(config?.kakaoReady)}
        naverReady={Boolean(config?.naverReady)}
        googleReady={Boolean(config?.googleReady)}
        busy={busy}
        onBusy={onBusy}
        onSoon={(name) =>
          setSoon(`${name} 로그인은 준비 중입니다. 다른 로그인 수단을 이용해 주세요.`)
        }
      />
    </section>
  );
}

export function AuthFooter({
  legalPrefix,
  demoLogin,
  onDemo,
  demoBusy
}: {
  legalPrefix: string;
  demoLogin?: boolean;
  onDemo?: (account: string) => void;
  demoBusy?: boolean;
}) {
  return (
    <footer className="login-footer">
      <p className="legal">
        {legalPrefix}{" "}
        <Link href="/terms">이용약관</Link>과 <Link href="/privacy">개인정보 처리방침</Link>에 동의하게 됩니다.
      </p>
      {demoLogin && onDemo ? (
        <section className="demo-link" aria-label="시연용 계정">
          <p>시연용 계정 · 로그인 후 개인·보호자 화면을 전환할 수 있어요.</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {[["MINJI", "김민지"], ["SOONJA", "김순자"], ["JIHUN", "박지훈"], ["SEOYEON", "이서연"]].map(([id, name]) =>
              <button key={id} type="button" disabled={demoBusy} onClick={() => onDemo(id)}>{name}로 시작</button>
            )}
          </div>
        </section>
      ) : null}
    </footer>
  );
}
