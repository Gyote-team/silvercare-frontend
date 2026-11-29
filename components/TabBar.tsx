"use client";

import Link from "next/link";

const tabs = [
  { href: "/home", id: "home", icon: "🏠", label: "홈" },
  { href: "/records", id: "records", icon: "📝", label: "건강 기록" },
  { href: "/documents", id: "documents", icon: "📄", label: "문서함" },
  { href: "/timeline", id: "timeline", icon: "🗂️", label: "병원 방문" },
  { href: "/chat", id: "chat", icon: "💬", label: "AI 채팅" }
] as const;

export function TabBar({ active, chatLocked }: { active: string; chatLocked?: boolean }) {
  return (
    <nav className="tabbar" aria-label="주 메뉴">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={active === tab.id ? "page" : undefined}
          className={`tab-btn${active === tab.id ? " active" : ""}`}
        >
          <span className="tab-icon">{tab.id === "chat" && chatLocked ? "🔒" : tab.icon}</span>
          <span className="tab-label">{tab.label}</span>
        </Link>
      ))}
    </nav>
  );
}
