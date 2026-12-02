"use client";

import { useEffect, useRef, useState } from "react";

export const TEXT_SIZE_KEY = "silvercare:text-size";
export const EASY_MODE_KEY = "silvercare:easy-mode";
export function readEasyMode() {
  try { return localStorage.getItem(EASY_MODE_KEY) === "true"; } catch { return false; }
}
export function applyEasyMode(enabled: boolean) {
  document.documentElement.dataset.easyMode = String(enabled);
  try { localStorage.setItem(EASY_MODE_KEY, String(enabled)); } catch { /* 저장 불가 시 현재 화면에만 적용한다. */ }
  window.dispatchEvent(new Event("silvercare:display-settings"));
}
export const textSizes = { normal: "기본", large: "크게", extra: "더 크게" } as const;
export type TextSize = keyof typeof textSizes;
export function readTextSize(): TextSize {
  try { const value = localStorage.getItem(TEXT_SIZE_KEY); return value && Object.hasOwn(textSizes, value) ? value as TextSize : "normal"; }
  catch { return "normal"; }
}
export function applyTextSize(value: TextSize) {
  document.documentElement.dataset.textSize = value;
  try { localStorage.setItem(TEXT_SIZE_KEY, value); } catch { /* 저장이 제한된 환경에서도 현재 화면에는 적용한다. */ }
  window.dispatchEvent(new Event("silvercare:display-settings"));
}

export function TextSizeSettings() {
  const [size, setSize] = useState<TextSize>("normal");
  const [easy, setEasy] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const sync = () => {
      setEasy(document.documentElement.dataset.easyMode === "true");
      const value = document.documentElement.dataset.textSize;
      setSize(value && Object.hasOwn(textSizes, value) ? value as TextSize : readTextSize());
    };
    sync();
    window.addEventListener("silvercare:display-settings", sync);
    return () => window.removeEventListener("silvercare:display-settings", sync);
  }, []);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);
  function close() { dialog.current?.close(); setOpen(false); trigger.current?.focus(); }
  return <>
    <button ref={trigger} className="text-size-trigger" type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`화면 설정, 글씨 ${textSizes[size]}, 쉬운 모드 ${easy ? "켜짐" : "꺼짐"}`}>
      <span aria-hidden="true">가<span>가</span></span><span>화면 설정</span>
    </button>
    <dialog className="text-size-dialog" ref={dialog} aria-labelledby="text-size-title" onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === dialog.current) { const box = dialog.current.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close(); } }}>
      <div className="text-size-heading"><div><p>편하게 읽을 수 있도록</p><h2 id="text-size-title">화면 설정</h2></div><button className="text-size-close" type="button" aria-label="화면 설정 닫기" onClick={close}>×</button></div>
      <p className="text-size-description">편한 화면을 골라 주세요. 글씨 크기와 쉬운 모드는 따로 설정할 수 있어요.</p>
      <label className="easy-mode-control" htmlFor="easy-mode-switch">
        <span><strong>쉬운 모드 <span className="easy-mode-state">{easy ? "켜짐" : "꺼짐"}</span></strong><small id="easy-mode-description">큰 버튼과 쉬운 말로 보여줘요. 복약 시간과 중요한 안내는 그대로 유지돼요.</small></span>
        <input id="easy-mode-switch" type="checkbox" role="switch" aria-describedby="easy-mode-description" checked={easy} onChange={event => { setEasy(event.target.checked); applyEasyMode(event.target.checked); }} />
        <span className="easy-mode-track" aria-hidden="true"><span /></span>
      </label>
      <p className="display-mode-feedback" role="status">{easy ? "쉬운 모드를 켰어요. 기본 입력부터 단계별로 보여줘요." : "일반 모드예요. 입력 항목과 설명을 함께 보여줘요."}</p>
      <p className="text-size-section-title">글씨 크기</p>
      <fieldset className="text-size-options"><legend className="sr">글씨 크기 선택</legend>
        {(Object.entries(textSizes) as [TextSize, string][]).map(([value, label]) => <label key={value} className={size === value ? "is-selected" : ""}>
          <input type="radio" name="text-size" value={value} checked={size === value} onChange={() => { setSize(value); applyTextSize(value); }} />
          <span className={`text-size-sample ${value}`} aria-hidden="true">가</span><span>{label}</span><span className="text-size-check" aria-hidden="true">{size === value ? "✓" : ""}</span>
        </label>)}
      </fieldset>
      <div className="text-size-preview"><strong>오늘도 건강한 하루</strong><p>복약 시간과 건강기록을 편하게 확인해요.</p></div>
      <button className="text-size-done" type="button" onClick={close}>설정 완료</button>
    </dialog>
  </>;
}

export function TextSizeSync() {
  useEffect(() => {
    const sync = () => { document.documentElement.dataset.textSize = readTextSize(); document.documentElement.dataset.easyMode = String(readEasyMode()); window.dispatchEvent(new Event("silvercare:display-settings")); };
    sync(); window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return null;
}
