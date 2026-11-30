"use client";

import type { Me } from "@/lib/api";
import { useEffect, useRef, type ReactNode } from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { NotificationMenu } from "@/components/NotificationMenu";
import { BrandLogo } from "@/components/BrandLogo";
import { TextSizeSettings } from "@/components/TextSizeSettings";
import { TabBar } from "@/components/TabBar";

type Props = {
  children: ReactNode;
  tab?: string;
  chatLocked?: boolean;
  scrollClassName?: string;
  showTopbar?: boolean;
  userName?: string;
  userRole?: Me["role"];
};

export function PhoneFrame({ children, tab, chatLocked, scrollClassName, showTopbar = true, userName, userRole }: Props) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const element = root.current;
    if (!element) return;
    const nav = element.querySelector(".tabbar");
    const composer = element.querySelector(".chat-composer");
    const update = () => {
      element.style.setProperty("--tabbar-height", `${nav?.getBoundingClientRect().height ?? 0}px`);
      element.style.setProperty("--composer-height", `${composer?.getBoundingClientRect().height ?? 0}px`);
    };
    const observer = new ResizeObserver(update);
    if (nav) observer.observe(nav);
    if (composer) observer.observe(composer);
    update();
    return () => observer.disconnect();
  }, [children]);
  return (
    <div ref={root} className="phone" data-role={userName ? userRole : undefined}>
      <div className="phone-screen">
        {showTopbar ? (
          <header className="app-topbar">
            {userName ? <NotificationMenu key={userRole ?? "unknown"} /> : null}
            <BrandLogo compact />
            {userName ? <AccountMenu userName={userName} /> : null}
          </header>
        ) : null}
        {showTopbar && userName && (userRole === "PATIENT" || userRole === "CAREGIVER") && (
          <div className="role-banner"><span className="role-banner-dot" aria-hidden="true" />
            <strong>{userRole === "PATIENT" ? "개인 계정" : "보호자 계정"}</strong>
            <span className="role-banner-description">{userRole === "PATIENT" ? "내 건강을 기록해요" : "함께 건강을 챙겨요"}</span>
            <TextSizeSettings />
          </div>
        )}
        <div className={`screen-scroll ${scrollClassName ?? ""}`}>{children}</div>
        {tab ? <TabBar active={tab} chatLocked={chatLocked} /> : null}
      </div>
    </div>
  );
}
