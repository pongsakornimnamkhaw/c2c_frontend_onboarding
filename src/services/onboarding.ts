"use client";
// ที่เก็บสถานะ Onboarding ระหว่างที่ยังไม่มี API
// เก็บใน localStorage เพื่อให้หน้า /employee, /manager และ /team เห็นสถานะเดียวกัน (รวมถึงข้ามแท็บ)
// เมื่อ Backend พร้อม ให้เปลี่ยนฟังก์ชันที่ export ด้านล่างเป็นการเรียก API
// และคงกฎใน nextStatus() / ตัวตรวจข้อมูลไว้ตรวจฝั่งหน้าเว็บ (Backend ต้องตรวจซ้ำเสมอ)

import { useSyncExternalStore } from "react";
import {
  type CriterionId,
  criteria,
  type EmployeeDocument,
  type Evaluation,
  employees,
  isClosed,
  managers,
  type Owner,
  type PhaseId,
  type PlanTask,
  type ProbationResult,
  seedDocuments,
  seedTasks,
  supportStaff,
  type TaskEvent,
  type TaskStatus,
} from "@/mocks/onboarding";

const key = "firstday.onboarding.demo.v3";
export type Action = TaskEvent["action"];
/** ผู้กระทำ: ฝ่ายที่รับผิดชอบงาน (รวมหัวหน้างาน) หรือพนักงานเจ้าของแผน */
export type Actor =
  | { role: "owner"; team: Owner; name: string }
  | { role: "employee"; employeeId: string; name: string };

type State = {
  tasks: PlanTask[];
  documents: EmployeeDocument[];
  evaluations: Evaluation[];
};
const seed: State = {
  tasks: seedTasks,
  documents: seedDocuments,
  evaluations: [],
};

/** คืนสถานะถัดไป หรือ null ถ้าการกระทำนี้ไม่อนุญาต (กฎเดียวกับที่ Backend ควรตรวจ) */
export function nextStatus(
  task: PlanTask,
  action: Action,
  actor: Actor,
): TaskStatus | null {
  const { kind, status } = task;
  const byOwner =
    actor.role === "owner" && actor.team === task.owner && kind !== "self";
  const byEmployee =
    actor.role === "employee" && actor.employeeId === task.employeeId;
  switch (action) {
    case "start":
      return byOwner && (status === "todo" || status === "issue_reported")
        ? "in_progress"
        : null;
    case "ready_for_pickup":
      return byOwner &&
        kind === "handover" &&
        (status === "todo" ||
          status === "in_progress" ||
          status === "issue_reported")
        ? "ready_for_pickup"
        : null;
    case "receive":
      return byEmployee && kind === "handover" && status === "ready_for_pickup"
        ? "received"
        : null;
    case "report_issue":
      return byEmployee && kind === "handover" && status === "ready_for_pickup"
        ? "issue_reported"
        : null;
    case "complete":
      if (isClosed(task)) return null;
      // งานส่งเอกสารปิดเองเมื่ออัปโหลดครบ ไม่มีปุ่มกดปิด
      if (task.link) return null;
      if (kind === "self") return byEmployee ? "done" : null;
      return byOwner && kind === "action" ? "done" : null;
  }
}

// ---------- store ----------

let state: State = seed;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

function isState(data: unknown): data is State {
  const d = data as State | null;
  return (
    Array.isArray(d?.tasks) &&
    Array.isArray(d?.documents) &&
    Array.isArray(d?.evaluations) &&
    d.tasks.every(
      (t) =>
        typeof t?.id === "string" &&
        typeof t?.status === "string" &&
        Array.isArray(t?.history),
    ) &&
    d.documents.every(
      (x) => typeof x?.id === "string" && typeof x?.status === "string",
    )
  );
}
function load() {
  loaded = true;
  try {
    const raw = localStorage.getItem(key);
    const data = raw ? JSON.parse(raw) : null;
    state = isState(data) ? data : seed;
  } catch {
    state = seed;
  }
}
function subscribe(listener: () => void) {
  if (!loaded) load();
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === key) {
      load();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
function getSnapshot() {
  if (!loaded) load();
  return state;
}
const getServerSnapshot = () => seed;

export function useOnboarding() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
export const usePlanTasks = () => useOnboarding().tasks;

/** บันทึกสถานะใหม่ คืนข้อความผิดพลาด หรือ null เมื่อสำเร็จ */
function commit(next: State): string | null {
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    return "บันทึกไม่ได้ โปรดตรวจสอบสิทธิ์จัดเก็บข้อมูลของเบราว์เซอร์";
  }
  state = next;
  emit();
  return null;
}
const now = () => new Date().toISOString();
const event = (by: string, action: Action, note?: string): TaskEvent => ({
  at: now(),
  by,
  action,
  ...(note?.trim() ? { note: note.trim() } : {}),
});

export function resetDemo() {
  try {
    localStorage.removeItem(key);
  } catch {}
  state = seed;
  emit();
}

// ---------- งาน ----------

export function applyAction(
  taskId: string,
  action: Action,
  actor: Actor,
  note?: string,
): string | null {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return "ไม่พบงานนี้";
  const status = nextStatus(task, action, actor);
  if (!status) return "สถานะงานเปลี่ยนไปแล้ว หรือคุณไม่มีสิทธิ์ทำรายการนี้";
  if (action === "report_issue" && !note?.trim()) return "กรุณาระบุปัญหาที่พบ";
  return commit({
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status,
            history: [...t.history, event(actor.name, action, note)],
          }
        : t,
    ),
  });
}

export type NewTask = {
  title: string;
  detail: string;
  phase: PhaseId;
  due: string;
  /** self = พนักงานทำ, action = หัวหน้างานทำ */
  kind: "self" | "action";
};
/** หัวหน้างานเพิ่มงานเฉพาะทีม งานที่เพิ่มเป็นงานเพิ่มเติมเสมอ ไม่ใช่งานบังคับ */
export function addTeamTask(
  employeeId: string,
  input: NewTask,
  actor: Actor,
): string | null {
  if (actor.role !== "owner" || actor.team !== "Manager")
    return "เฉพาะหัวหน้างานเท่านั้นที่เพิ่มงานได้";
  const employee = employees.find((e) => e.id === employeeId);
  if (!employee) return "ไม่พบพนักงาน";
  const title = input.title.trim();
  if (!title) return "กรุณาใส่ชื่องาน";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.due)) return "กรุณาเลือกวันครบกำหนด";
  const plan = state.tasks.filter((t) => t.employeeId === employeeId);
  if (plan.some((t) => t.title === title)) return "มีงานชื่อนี้ในแผนแล้ว";
  const task: PlanTask = {
    id: `${employeeId}-team-${Date.now()}`,
    employeeId,
    title,
    ...(input.detail.trim() ? { detail: input.detail.trim() } : {}),
    phase: input.phase,
    owner: input.kind === "self" ? "Employee" : "Manager",
    kind: input.kind,
    mandatory: false,
    due: input.due,
    status: "todo",
    history: [],
    createdBy: actor.name,
  };
  return commit({ ...state, tasks: [...state.tasks, task] });
}

/** ลบได้เฉพาะงานเพิ่มเติมที่หัวหน้าเพิ่มเองและยังไม่เสร็จ งานบังคับลบไม่ได้ */
export function canRemove(task: PlanTask) {
  return !task.mandatory && !!task.createdBy && !isClosed(task);
}
export function removeTeamTask(taskId: string, actor: Actor): string | null {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return "ไม่พบงานนี้";
  if (actor.role !== "owner" || actor.team !== "Manager" || !canRemove(task))
    return "งานบังคับหรืองานที่เสร็จแล้วลบไม่ได้";
  return commit({
    ...state,
    tasks: state.tasks.filter((t) => t.id !== taskId),
  });
}

// ---------- เอกสาร ----------

export const docRules = {
  types: ["application/pdf", "image/jpeg", "image/png"],
  accept: ".pdf,.jpg,.jpeg,.png",
  maxBytes: 5 * 1024 * 1024,
};
/**
 * บันทึกการส่งเอกสาร (ระบบสาธิตเก็บเฉพาะชื่อและขนาดไฟล์ ไม่ได้อัปโหลดไฟล์จริง)
 * เมื่อเอกสารบังคับส่งครบ งาน "ส่งเอกสารเริ่มงาน" จะเสร็จอัตโนมัติ
 */
export function submitDocument(
  docId: string,
  file: { name: string; size: number; type: string },
  actor: Actor,
): string | null {
  const doc = state.documents.find((d) => d.id === docId);
  if (!doc) return "ไม่พบเอกสาร";
  if (actor.role !== "employee" || actor.employeeId !== doc.employeeId)
    return "คุณไม่มีสิทธิ์ส่งเอกสารนี้";
  if (doc.status === "submitted" || doc.status === "approved")
    return "เอกสารนี้ส่งแล้ว";
  if (!docRules.types.includes(file.type))
    return "รองรับเฉพาะไฟล์ PDF, JPG หรือ PNG";
  if (file.size > docRules.maxBytes) return "ไฟล์ต้องมีขนาดไม่เกิน 5 MB";
  const at = now();
  const documents = state.documents.map((d) =>
    d.id === docId
      ? {
          ...d,
          status: "submitted" as const,
          file: { name: file.name, size: file.size, at },
          review: undefined,
        }
      : d,
  );
  const complete = documents
    .filter((d) => d.employeeId === doc.employeeId && d.required)
    .every((d) => d.status === "submitted" || d.status === "approved");
  const tasks = complete
    ? state.tasks.map((t) =>
        t.employeeId === doc.employeeId && t.link && t.status !== "done"
          ? {
              ...t,
              status: "done" as const,
              history: [
                ...t.history,
                event(actor.name, "complete", "ส่งเอกสารบังคับครบแล้ว"),
              ],
            }
          : t,
      )
    : state.tasks;
  return commit({ ...state, documents, tasks });
}

/** สำหรับหน้า HR (คนที่ 1): บันทึกผลตรวจเอกสาร */
export function reviewDocument(
  docId: string,
  approve: boolean,
  reviewer: string,
  note?: string,
): string | null {
  const doc = state.documents.find((d) => d.id === docId);
  if (!doc || doc.status !== "submitted") return "เอกสารนี้ไม่ได้รอตรวจ";
  if (!approve && !note?.trim()) return "กรุณาระบุเหตุผลที่ตีกลับ";
  return commit({
    ...state,
    documents: state.documents.map((d) =>
      d.id === docId
        ? {
            ...d,
            status: approve ? "approved" : "rejected",
            review: {
              by: reviewer,
              at: now(),
              ...(note?.trim() ? { note: note.trim() } : {}),
            },
          }
        : d,
    ),
  });
}

// ---------- ประเมินทดลองงาน ----------

export type EvaluationInput = {
  scores: Partial<Record<CriterionId, number>>;
  result: ProbationResult | "";
  comment: string;
};
export function submitEvaluation(
  employeeId: string,
  input: EvaluationInput,
  actor: Actor,
): string | null {
  if (actor.role !== "owner" || actor.team !== "Manager")
    return "เฉพาะหัวหน้างานเท่านั้นที่ส่งผลประเมินได้";
  if (state.evaluations.some((e) => e.employeeId === employeeId))
    return "ส่งผลประเมินของพนักงานคนนี้แล้ว";
  const scores = {} as Record<CriterionId, number>;
  for (const c of criteria) {
    const v = input.scores[c.id];
    if (!v || v < 1 || v > 5) return `กรุณาให้คะแนน "${c.label}"`;
    scores[c.id] = v;
  }
  if (!input.result) return "กรุณาเลือกผลการประเมิน";
  const comment = input.comment.trim();
  if (input.result !== "pass" && !comment)
    return "กรุณาระบุเหตุผลเมื่อขยายเวลาหรือไม่ผ่านทดลองงาน";
  const evaluation: Evaluation = {
    employeeId,
    scores,
    result: input.result,
    comment,
    by: actor.name,
    at: now(),
  };
  return commit({
    ...state,
    evaluations: [...state.evaluations, evaluation],
    tasks: state.tasks.map((t) =>
      t.id === `${employeeId}-probation` && t.status !== "done"
        ? {
            ...t,
            status: "done",
            history: [
              ...t.history,
              event(actor.name, "complete", "ส่งผลประเมินแล้ว"),
            ],
          }
        : t,
    ),
  });
}

// ---------- ผู้ใช้จำลองสำหรับสาธิต (ไม่บันทึกถาวร) ----------

type Viewer = { employeeId: string; managerId: string; supportId: string };
const defaultViewer: Viewer = {
  employeeId: employees[0].id,
  managerId: managers[0].id,
  supportId: supportStaff[0].id,
};
let viewer = defaultViewer;
const viewerListeners = new Set<() => void>();
function subscribeViewer(listener: () => void) {
  viewerListeners.add(listener);
  return () => {
    viewerListeners.delete(listener);
  };
}
export function useViewer() {
  return useSyncExternalStore(
    subscribeViewer,
    () => viewer,
    () => defaultViewer,
  );
}
export function setViewer(patch: Partial<Viewer>) {
  viewer = { ...viewer, ...patch };
  for (const l of viewerListeners) l();
}

// ---------- ข้อความ ----------

export const statusLabel: Record<TaskStatus, string> = {
  todo: "ยังไม่เริ่ม",
  in_progress: "กำลังดำเนินการ",
  ready_for_pickup: "รอพนักงานยืนยันรับ",
  received: "รับแล้ว",
  issue_reported: "มีปัญหา",
  done: "เสร็จแล้ว",
  skipped: "ข้าม",
};
export const actionLabel: Record<Action, string> = {
  start: "เริ่มดำเนินการ",
  ready_for_pickup: "ส่งมอบแล้ว",
  receive: "ยืนยันรับแล้ว",
  report_issue: "แจ้งปัญหา",
  complete: "ทำเสร็จแล้ว",
};
export function timeTH(iso: string) {
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(new Date(iso));
}
