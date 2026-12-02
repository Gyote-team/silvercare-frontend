"use client";
import { AppSelect } from "@/components/AppSelect";
import { useId, useState, type FormEvent } from "react";
import { useEasyMode } from "@/lib/useEasyMode";
import { localDateTime, scheduleTypes, scheduleStatuses, type ScheduleInput, type ScheduleType, type ScheduleStatus } from "@/lib/schedules";


function DateTimeFields({ label, value, onChange, required = false, easy }: { label: "시작" | "종료"; value: string; onChange: (value: string) => void; required?: boolean; easy: boolean }) {
  const [date = "", time = ""] = value.split("T");
  return <>
    <div hidden={easy}><label>{label} 일시{!required && " (선택)"}<input type="datetime-local" value={date && time ? value : ""} disabled={easy} required={!easy && required} min={required ? "2000-01-01T00:00" : undefined} max={required ? "2100-12-31T23:59" : undefined} onChange={event => onChange(event.target.value)} /></label></div>
    <div className="easy-date-time" hidden={!easy}>
      <label>{label} 날짜{!required && " (선택)"}<input type="date" value={date} disabled={!easy} required={easy && (required || !!time)} min="2000-01-01" max="2100-12-31" onChange={event => onChange(event.target.value || time ? event.target.value + "T" + time : "")} /></label>
      <label>{label} 시간{!required && " (선택)"}<input type="time" value={time} disabled={!easy} required={easy && (required || !!date)} onChange={event => onChange(event.target.value || date ? date + "T" + event.target.value : "")} /></label>
      {!required && value && <button type="button" className="candidate-button" onClick={() => onChange("")}>종료 날짜·시간 지우기</button>}
    </div>
  </>;
}

export function ScheduleForm({ initial, lockedType, allowMultiple = false, editing = false, busy = false, submitLabel, onSave, onCancel }: {
  initial?: Partial<ScheduleInput> & { status?: ScheduleStatus }; lockedType?: ScheduleType; allowMultiple?: boolean;
  editing?: boolean; busy?: boolean; submitLabel: string; onSave: (inputs: ScheduleInput[], status: ScheduleStatus) => void; onCancel?: () => void;
}) {
  const easy = useEasyMode();
  const reminderHelpId = useId();
  const [optionsOpen, setOptionsOpen] = useState(!!(initial?.endsAt || (initial?.repeatFrequency && initial.repeatFrequency !== "NONE")));
  const [title, setTitle] = useState(initial?.title ?? "");
  const [type, setType] = useState<ScheduleType>(lockedType ?? initial?.scheduleType ?? "PERSONAL");
  const [start, setStart] = useState(initial?.startsAt ? localDateTime(initial.startsAt) : "");
  const [end, setEnd] = useState(initial?.endsAt ? localDateTime(initial.endsAt) : "");
  const [repeat, setRepeat] = useState<ScheduleInput["repeatFrequency"]>(initial?.repeatFrequency ?? "NONE");
  const [interval, setInterval] = useState(initial?.repeatInterval ?? 1);
  const [until, setUntil] = useState(initial?.repeatUntil ?? "");
  const [status, setStatus] = useState<ScheduleStatus>(initial?.status ?? "SCHEDULED");
  const [notificationEnabled, setNotificationEnabled] = useState(initial?.notificationEnabled ?? true);
  const [extra, setExtra] = useState<string[]>([]);
  const [error, setError] = useState("");
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setError("");
    const form = event.currentTarget;
    if (easy && !form.checkValidity()) {
      setOptionsOpen(true); setError("입력한 제목·날짜·반복 조건을 확인해 주세요.");
      requestAnimationFrame(() => form.reportValidity()); return;
    }
    const begins = new Date(`${start}+09:00`).getTime();
    const finishes = end ? new Date(`${end}+09:00`).getTime() : null;
    if (!title.trim() || !Number.isFinite(begins) || (finishes !== null && (!Number.isFinite(finishes) || finishes <= begins))) { setError("제목과 시작·종료 일시를 확인해 주세요."); setOptionsOpen(true); return; }
    if (repeat !== "NONE" && (!until || until < start.slice(0, 10))) { setError("반복 종료일은 시작일 이후로 선택해 주세요."); setOptionsOpen(true); return; }
    if (repeat !== "NONE" && (!Number.isInteger(interval) || interval < 1 || interval > 30)) { setError("반복 간격은 1부터 30까지 정수로 입력해 주세요."); setOptionsOpen(true); return; }
    const starts = [begins, ...extra.map(time => time ? new Date(`${start.slice(0, 10)}T${time}+09:00`).getTime() : NaN)];
    if (starts.some(time => !Number.isFinite(time)) || new Set(starts).size !== starts.length) { setError("복약 시간을 빠짐없이, 서로 다르게 선택해 주세요."); setOptionsOpen(true); return; }
    onSave(starts.map(time => ({ title: title.trim(), scheduleType: type, notificationEnabled: type === "MEDICATION" && notificationEnabled, startsAt: new Date(time).toISOString(), endsAt: finishes === null ? null : new Date(time + finishes - begins).toISOString(), repeatFrequency: repeat, repeatInterval: repeat === "NONE" ? 1 : interval, repeatUntil: repeat === "NONE" ? null : until })), status);
  }
  return <form className="schedule-form" onSubmit={save} noValidate={easy}><fieldset disabled={busy}>
    <label>일정 제목<input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} required /></label>
    {editing && lockedType && <p className="candidate-meta">{scheduleTypes[lockedType]} 일정 · 승인한 후보의 종류를 유지해요.</p>}
    {!lockedType && <label>일정 종류<AppSelect value={type} onChange={e => { setType(e.target.value as ScheduleType); setRepeat("NONE"); setExtra([]); setNotificationEnabled(true); }}>{Object.entries(scheduleTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</AppSelect></label>}
    <p className="candidate-meta">모든 일시는 한국 시간 기준이에요.</p>
    {type === "MEDICATION" && <label className="schedule-notification-control"><span><strong>복약 알림 {notificationEnabled ? "켜짐" : "꺼짐"}</strong><small id={reminderHelpId}>이 시간대의 앱 안 알림과 브라우저 푸시에 함께 적용돼요. 꺼도 일정은 유지돼요.</small></span><input type="checkbox" role="switch" aria-label="복약 알림 받기" aria-describedby={reminderHelpId} checked={notificationEnabled} onChange={event => setNotificationEnabled(event.target.checked)} /><span className="schedule-notification-track" aria-hidden="true"><span /></span></label>}
    <DateTimeFields label="시작" value={start} onChange={setStart} required easy={easy} />
    {easy && <button className="easy-extra-toggle" type="button" aria-expanded={optionsOpen} aria-controls="schedule-extras" onClick={() => setOptionsOpen(value => !value)}>{optionsOpen ? "추가 설정 접기" : type === "MEDICATION" ? "반복·복약 시간 추가 설정" : "종료 시간 추가 설정"}</button>}
    <div id="schedule-extras" hidden={easy && !optionsOpen}>
    <DateTimeFields label="종료" value={end} onChange={setEnd} easy={easy} />
    {type === "MEDICATION" && <>
      <label>반복<AppSelect value={repeat} onChange={e => setRepeat(e.target.value as ScheduleInput["repeatFrequency"])}><option value="NONE">반복 안 함</option><option value="DAILY">매일</option><option value="WEEKLY">매주</option></AppSelect></label>
      {easy && repeat !== "NONE" && <p className="candidate-notice">반복 종료일은 마지막으로 일정을 등록할 날짜예요. 선택한 날짜를 포함해 반복해요.</p>}
      {repeat !== "NONE" && <><label>반복 간격 ({repeat === "DAILY" ? "일" : "주"})<input type="number" min={1} max={30} value={interval} onChange={e => setInterval(Number(e.target.value))} required /></label><label>반복 종료일<input type="date" value={until} onChange={e => setUntil(e.target.value)} min={start.slice(0, 10)} required /></label><p className="candidate-meta">시작일부터 최대 1년까지, 종료일을 포함해 반복해요.</p></>}
      {allowMultiple && <>{extra.map((time, index) => <div className="schedule-extra" key={index}><label>추가 복약 시간 {index + 1}<input type="time" value={time} onChange={e => setExtra(values => values.map((value, i) => i === index ? e.target.value : value))} required /></label><button type="button" aria-label={`추가 복약 시간 ${index + 1} 제거`} onClick={() => setExtra(values => values.filter((_, i) => i !== index))}>제거</button></div>)}{extra.length < 7 && <button className="candidate-button" type="button" onClick={() => setExtra(values => [...values, ""])}>+ 복약 시간 추가</button>}<p className="candidate-meta">추가 시간은 같은 시작일과 반복 규칙을 사용해요. 시간대별 일정으로 함께 등록돼요.</p></>}
    </>}
    </div>
    {editing && <label>일정 상태<AppSelect value={status} onChange={e => setStatus(e.target.value as ScheduleStatus)}>{Object.entries(scheduleStatuses).filter(([key]) => key !== "CANCELLED").map(([key, label]) => <option key={key} value={key}>{label}</option>)}</AppSelect></label>}
    {easy && !optionsOpen && (end || repeat !== "NONE" || extra.length > 0) && <p className="candidate-notice">추가 설정이 적용돼 있어요. {repeat !== "NONE" ? `${interval}${repeat === "DAILY" ? "일" : "주"}마다 · ${until || "종료일 입력 필요"}까지` : "반복 안 함"}{end ? ` · 종료 ${end.replace("T", " ")}` : ""}{extra.length ? ` · 추가 복약 시간 ${extra.join(", ")}` : ""}</p>}
    {editing && <p className="candidate-notice">완료 처리 후에는 수정하거나 다시 예정으로 바꿀 수 없어요. 취소는 일정 취소·삭제 버튼을 이용해 주세요.{repeat !== "NONE" && " 수정·완료·삭제는 이 시간대의 반복 전체에 적용돼요."}</p>}
    {error && <p role="alert">{error}</p>}
    <button className="candidate-button schedule-primary" type="submit">{busy ? "처리 중…" : submitLabel}</button>
    {onCancel && <button className="candidate-button" type="button" onClick={onCancel}>수정 취소</button>}
  </fieldset></form>;
}
