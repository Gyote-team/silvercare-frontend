"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type SelectHTMLAttributes } from "react";
import { createPortal } from "react-dom";

type Choice = { value: string; label: string; disabled: boolean };
type Menu = { choices: Choice[]; active: number; style: CSSProperties };
function menuStyle(select: HTMLSelectElement): CSSProperties {
    const box = select.getBoundingClientRect();
    const computed = getComputedStyle(select);
    const clip = select.closest(".screen-scroll")?.getBoundingClientRect();
    const viewportBottom = clip?.bottom ?? window.innerHeight;
    const viewportTop = clip?.top ?? 0;
    const below = viewportBottom - box.bottom - 12;
    const above = box.top - viewportTop - 12;
    const flip = below < 180 && above > below;
    const width = Math.min(Math.max(box.width, 200), window.innerWidth - 24);
    return {
      position: "fixed", width, left: Math.max(12, Math.min(box.left, window.innerWidth - width - 12)),
      ...(flip ? { bottom: window.innerHeight - box.top + 6 } : { top: box.bottom + 6 }),
      maxHeight: Math.max(70, Math.min(320, flip ? above : below)), fontFamily: computed.fontFamily, fontSize: computed.fontSize,
      "--select-accent": computed.getPropertyValue("--accent"), "--select-soft": computed.getPropertyValue("--accent-soft"),
      "--accent": computed.getPropertyValue("--accent"), "--accent-border": computed.getPropertyValue("--accent-border"),
      "--accent-shadow": computed.getPropertyValue("--accent-shadow"), "--focus-ring": computed.getPropertyValue("--focus-ring")
    } as CSSProperties & { [key: `--${string}`]: string | number };
}


// 실제 select의 값·폼 검증·change 이벤트는 유지하고 펼쳐지는 목록만 공통 UI로 제공한다.
export function AppSelect({ children, className, onChange, onPointerDown, onMouseDown, onKeyDown, disabled, value, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const native = useRef<HTMLSelectElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const [menu, setMenu] = useState<Menu | null>(null);
  const typed = useRef({ text: "", at: 0 });
  const optionsKey = useRef<string | undefined>(undefined);
  useEffect(() => { setMenu(null); }, [disabled, value]);
  useEffect(() => {
    const key = JSON.stringify(Array.from(native.current?.options ?? [], option => [option.value, option.label, option.disabled, option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled]));
    if (optionsKey.current !== undefined && optionsKey.current !== key) setMenu(null);
    optionsKey.current = key;
  });
  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => { if (!native.current?.contains(event.target as Node) && !list.current?.contains(event.target as Node)) setMenu(null); };
    const scroll = (event: Event) => {
      if (event.target instanceof Node && list.current?.contains(event.target)) return;
      const select = native.current;
      if (!select) { setMenu(null); return; }
      const box = select.getBoundingClientRect();
      const clip = select.closest(".screen-scroll")?.getBoundingClientRect();
      if (box.bottom <= (clip?.top ?? 0) || box.top >= (clip?.bottom ?? window.innerHeight)) { setMenu(null); return; }
      setMenu(previous => previous ? { ...previous, style: menuStyle(select) } : null);
    };
    const close = () => setMenu(null);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", close);
    window.addEventListener("silvercare:display-settings", close);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("scroll", scroll, true); window.removeEventListener("resize", close); window.removeEventListener("silvercare:display-settings", close); };
  }, [!!menu]);
  useEffect(() => {
    if (menu) document.getElementById(`${id}-${menu.active}`)?.scrollIntoView({ block: "nearest" });
  }, [menu?.active, id]);

  function open() {
    const select = native.current;
    if (!select || disabled) return;
    select.focus();
    const choices = Array.from(select.options, option => ({ value: option.value, label: option.label, disabled: option.disabled || (option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled) }));
    setMenu({ choices, active: Math.max(0, select.selectedIndex), style: menuStyle(select) });
  }
  function choose(index: number) {
    const select = native.current;
    const choice = menu?.choices[index];
    if (!select || !choice || choice.disabled) return;
    setMenu(null);
    if (select.value !== choice.value) {
      select.value = choice.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (select.isConnected) select.focus();
  }
  function move(direction: number, edge?: boolean) {
    if (!menu) { open(); return; }
    let next = edge ? (direction > 0 ? -1 : menu.choices.length) : menu.active;
    for (let count = 0; count < menu.choices.length; count++) {
      next = (next + direction + menu.choices.length) % menu.choices.length;
      if (!menu.choices[next].disabled) { setMenu({ ...menu, active: next }); return; }
    }
  }
  return <>
    <select {...props} ref={native} value={value} disabled={disabled} className={`app-select ${className ?? ""}`} aria-expanded={!!menu} aria-haspopup="listbox" aria-controls={menu ? id : undefined} aria-activedescendant={menu ? `${id}-${menu.active}` : undefined}
      onChange={event => { setMenu(null); onChange?.(event); }}
      onPointerDown={event => { onPointerDown?.(event); if (!event.defaultPrevented && !disabled) { event.preventDefault(); if (menu) setMenu(null); else open(); } }}
      onMouseDown={event => { onMouseDown?.(event); event.preventDefault(); }}
      onKeyDown={event => {
        onKeyDown?.(event); if (event.defaultPrevented || disabled || event.nativeEvent.isComposing) return;
        if (event.key === "Escape") { if (menu) { event.preventDefault(); event.stopPropagation(); setMenu(null); } return; }
        if (event.key === "Tab") { setMenu(null); return; }
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (menu) choose(menu.active); else open(); return; }
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) { event.preventDefault(); move(event.key === "ArrowDown" || event.key === "Home" ? 1 : -1, event.key === "Home" || event.key === "End"); return; }
        if (menu && event.key.length === 1) {
          event.preventDefault(); const at = Date.now(); const text = (at - typed.current.at < 700 ? typed.current.text : "") + event.key.toLocaleLowerCase(); typed.current = { text, at };
          const index = menu.choices.findIndex(choice => !choice.disabled && choice.label.toLocaleLowerCase().startsWith(text));
          if (index >= 0) setMenu({ ...menu, active: index });
        }
      }}>{children}</select>
    {menu && createPortal(<div ref={list} id={id} className="app-select-menu" role="listbox" aria-label={props["aria-label"] ?? native.current?.labels?.[0]?.textContent?.trim() ?? "항목 선택"} style={menu.style}>
      {menu.choices.map((choice, index) => <div key={`${index}:${choice.value}`} id={`${id}-${index}`} role="option" aria-selected={choice.value === native.current?.value} aria-disabled={choice.disabled || undefined} className={`app-select-option${index === menu.active ? " is-active" : ""}`} onPointerMove={() => { if (!choice.disabled) setMenu(previous => previous ? { ...previous, active: index } : null); }} onPointerDown={event => event.preventDefault()} onClick={event => { event.preventDefault(); event.stopPropagation(); choose(index); }}>
        <span>{choice.label}</span><span aria-hidden="true" className="app-select-check">{choice.value === native.current?.value ? "✓" : ""}</span>
      </div>)}
    </div>, document.body)}
  </>;
}
