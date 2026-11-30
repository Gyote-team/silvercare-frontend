import { api, ApiRequestError } from "./api";
import type { ScheduleType } from "./schedules";
export type HomeSchedule = { scheduleId: string; title: string; scheduleType: ScheduleType; nextOccurrenceAt: string };
export type HomeAgenda = { patientId: string; name: string; todayScheduleCount: number; remainingTodayCount: number; upcomingSchedules: HomeSchedule[] };
export type PatientHome = { asOf: string; agenda: HomeAgenda; inviteCode: string; recentRecords: { recordId: string; body: string; recordedAt: string; authorName: string; proxyWritten: boolean }[] };
export type CaregiverHome = { asOf: string; patients: HomeAgenda[]; connectionRequired: boolean };
export type HomeSummary = { asOf: string; agenda: HomeAgenda; personal?: PatientHome; patients?: HomeAgenda[] };
export async function loadHomeSummary(patientId: string | undefined, signal: AbortSignal): Promise<HomeSummary> {
  if (!patientId) {
    const home = await api<PatientHome>("/api/home/patient", { signal });
    return { asOf: home.asOf, agenda: home.agenda, personal: home };
  }
  const home = await api<CaregiverHome>("/api/home/caregiver", { signal });
  const agenda = home.patients.find(patient => patient.patientId === patientId);
  if (!agenda) throw new ApiRequestError(403, "연결된 개인을 다시 선택해 주세요.");
  return { asOf: home.asOf, agenda, patients: home.patients };
}
