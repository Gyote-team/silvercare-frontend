"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { PhoneFrame } from "@/components/PhoneFrame";
import { rememberAccount } from "@/lib/accountHint";
import { api } from "@/lib/api";

export default function RolePage() {
  const router = useRouter();
  const [role, setRole] = useState<"PATIENT" | "CAREGIVER" | "">("");
  const [error, setError] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!role) {
      return;
    }
    const label = role === "PATIENT" ? "개인" : "보호자";
    const ok = window.confirm(`${label}으로 시작할까요?\n나중에 계정 메뉴에서 개인·보호자 화면을 전환할 수 있습니다.`);
    if (!ok) {
      return;
    }
    try {
      await api("/api/role", {
        method: "POST",
        body: JSON.stringify({ role })
      });
      rememberAccount();
      router.replace("/home");
    } catch {
      setError(true);
    }
  }

  return (
    <PhoneFrame scrollClassName="login-screen">
      <header className="login-hero login-hero-short">
        <BrandLogo compact />
        <h1 className="page-title">어떻게 쓰시나요?</h1>
        <p className="page-sub">내 기록을 남기거나 연결된 개인의 기록을 함께 관리할 수 있어요.</p>
      </header>
      <form className="role-form" onSubmit={onSubmit}>
        {error ? <p className="msg error">역할을 고를 수 없습니다. 다시 눌러 주세요.</p> : null}
        <label className="role-card">
          <input type="radio" name="role" value="PATIENT" required onChange={() => setRole("PATIENT")} />
          <span className="role-card-body">
            <strong>개인</strong>
            <span>내 진료와 건강기록을 남깁니다. 보호자에게 초대 코드를 보여 줍니다.</span>
          </span>
        </label>
        <label className="role-card">
          <input type="radio" name="role" value="CAREGIVER" required onChange={() => setRole("CAREGIVER")} />
          <span className="role-card-body">
            <strong>보호자</strong>
            <span>개인이 보여 준 코드로 연결을 요청합니다. 수락 후 해당 개인의 건강기록을 함께 관리할 수 있습니다.</span>
          </span>
        </label>
        <p className="role-warn">처음 사용할 화면을 선택해 주세요. 나중에 같은 로그인으로 개인·보호자 화면을 전환할 수 있어요.</p>
        <button className="btn-primary" type="submit">
          이 역할로 시작
        </button>
      </form>
    </PhoneFrame>
  );
}
