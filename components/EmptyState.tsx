import type { ReactNode } from "react";
import "./empty-state.css";

export function EmptyState({ title, description, kind = "record", children }: {
  title: string;
  description: string;
  kind?: "record" | "visit" | "document" | "connection" | "schedule";
  children?: ReactNode;
}) {
  return <section className="empty-state">
    <span className="empty-state-icon" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none">
      {kind === "connection" ? <><circle cx="11" cy="10" r="4" /><path d="M3 27v-3a8 8 0 0 1 16 0v3M23 9h6m-3-3v6M23 20h6m-6 5h6" /></>
        : kind === "visit" || kind === "schedule" ? <><rect x="4" y="7" width="24" height="22" rx="4" /><path d="M10 3v8M22 3v8M4 15h24M12 22h8m-4-4v8" /></>
        : <><path d="M19 3H8a3 3 0 0 0-3 3v20a3 3 0 0 0 3 3h16a3 3 0 0 0 3-3V11L19 3Z" /><path d="M18 3v9h9M11 18h10M11 23h7" /></>}
    </svg></span>
    <h2>{title}</h2>
    <p>{description}</p>
    {children && <div className="empty-state-actions">{children}</div>}
  </section>;
}
