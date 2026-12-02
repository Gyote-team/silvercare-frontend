import type { ReactNode } from "react";
import { FeatureIcon } from "@/components/FeatureIcon";
import "./empty-state.css";

export function EmptyState({ title, description, kind = "record", children }: {
  title: string;
  description: string;
  kind?: "record" | "visit" | "document" | "connection" | "schedule";
  children?: ReactNode;
}) {
  return <section className="empty-state">
    <span className="empty-state-icon" aria-hidden="true">{kind === "connection" ? <svg viewBox="0 0 32 32" fill="none"><circle cx="11" cy="10" r="4" /><path d="M3 27v-3a8 8 0 0 1 16 0v3M23 9h6m-3-3v6M23 20h6m-6 5h6" /></svg> : <FeatureIcon name={kind} />}</span>
    <h2>{title}</h2>
    <p>{description}</p>
    {children && <div className="empty-state-actions">{children}</div>}
  </section>;
}
