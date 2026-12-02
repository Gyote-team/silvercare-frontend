export type FeatureIconName = "record" | "document" | "visit" | "schedule";

/** 글꼴과 줄 높이가 바뀌어도 상자 중앙을 유지하는 장식용 아이콘입니다. */
export function FeatureIcon({ name }: { name: FeatureIconName }) {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {name === "record" && <><path d="m15 4 5 5M4 20l4-1 12-12a2.1 2.1 0 0 0-3-3L5 16z" /><path d="M12 20h8" /></>}
    {name === "document" && <><path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8M8 16h6" /></>}
    {name === "visit" && <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M8 15h2M14 15h2" /></>}
    {name === "schedule" && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
  </svg>;
}
