"use client";
// ที่เก็บสถานะ Onboarding ระหว่างที่ยังไม่ต่อ API
// เก็บใน localStorage เพื่อให้หน้า /employee, /manager, /team และ /hr เห็นสถานะเดียวกัน (รวมถึงข้ามแท็บ)
//
// กฎทั้งหมดเลียนแบบ Backend (c2c_backend_onboarding) เพื่อให้ต่อ API แล้วพฤติกรรมเหมือนเดิม
// - เปลี่ยนสถานะ: Onboarding.Domain/Entities/PlanTask.cs
// - สิทธิ์/รายงานตัว/นัดรับ: Onboarding.Application/Tasks/HandoverService.cs, TaskAccess.cs
// - เอกสาร: Documents/DocumentReviewService.cs · เพิ่ม/ลบงาน: Plans/PlanTaskEditor.cs
// - ประเมินทดลองงาน: Probation/ProbationService.cs
// ฟังก์ชันที่เปลี่ยนข้อมูลเป็น async และคืนข้อความผิดพลาด (ภาษาไทยเหมือน ProblemDetails.detail) หรือ null
// ตอนต่อ API ให้แทนตัวในฟังก์ชันด้วย fetch ตาม endpoint ที่ระบุไว้ในแต่ละฟังก์ชัน

import { useSyncExternalStore } from "react";
import {
  addDays,
  type Criterion,
  criteria,
  type Evaluation,
  employees,
  isClosed,
  managers,
  type Owner,
  type PhaseId,
  type PlanInfo,
  type PlanTask,
  type ProbationResult,
  seedPlans,
  seedTasks,
  supportStaff,
  type TaskEvent,
  type TaskStatus,
} from "@/mocks/onboarding";

const key = "firstday.onboarding.demo.v4";

/** คำสั่งที่ทำกับงานได้ ชื่อตรงกับ endpoint ของ Backend */
export type Command =
  | "start" // POST /api/tasks/{id}/start
  | "complete" // POST /api/tasks/{id}/complete
  | "skip" // POST /api/tasks/{id}/skip
  | "ready_for_pickup" // POST /api/tasks/{id}/ready-for-pickup
  | "receive" // POST /api/me/tasks/{id}/receive
  | "report_issue"; // POST /api/me/tasks/{id}/report-issue
/** @deprecated ใช้ Command */
export type Action = Command;

/**
 * ผู้ใช้ที่ทำรายการ
 * - owner: เจ้าหน้าที่ของทีม หรือหัวหน้างาน (team = "Manager" พร้อม managerId)
 * - employee: พนักงานใหม่เจ้าของแผน
 */
export type Actor =
  | { role: "owner"; team: Owner; name: string; managerId?: string }
  | { role: "employee"; employeeId: string; name: string };

type State = {
  tasks: PlanTask[];
  plans: PlanInfo[];
  evaluations: Evaluation[];
};
const seed: State = { tasks: seedTasks, plans: seedPlans, evaluations: [] };

// ---------- สิทธิ์และกติกาเปลี่ยนสถานะ ----------

/** ผู้รับงาน (TaskAccess.IsAssigneeAsync) */
export function isAssignee(task: PlanTask, actor: Actor) {
  if (actor.role === "employee")
    return task.owner === "Employee" && task.employeeId === actor.employeeId;
  if (actor.team !== task.owner || task.owner === "Employee") return false;
  if (task.owner === "Manager" && actor.managerId) {
    const e = employees.find((x) => x.id === task.employeeId);
    return e?.manager.id === actor.managerId;
  }
  return true;
}
const isPlanOwner = (task: PlanTask, actor: Actor) =>
  actor.role === "employee" && actor.employeeId === task.employeeId;

/**
 * ตรวจคำสั่งกับงาน คืนข้อความผิดพลาด หรือ null ถ้าทำได้
 * ข้อความและเงื่อนไขตรงกับ Backend
 */
export function check(
  task: PlanTask,
  command: Command,
  actor: Actor,
  plan?: PlanInfo,
): string | null {
  const { status } = task;
  const handover = task.kind === "handover";
  switch (command) {
    case "start":
      if (!isAssignee(task, actor)) return "คุณไม่มีสิทธิ์ทำรายการนี้";
      if (task.requiresUpload) return "งานเอกสารเริ่มเมื่ออัปโหลดไฟล์";
      return status === "todo" || status === "issue_reported"
        ? null
        : "เริ่มงานได้เฉพาะงานที่ยังไม่เริ่มหรือมีการแจ้งปัญหา";
    case "complete":
      if (!isAssignee(task, actor)) return "คุณไม่มีสิทธิ์ทำรายการนี้";
      if (handover) return "งานส่งมอบต้องให้พนักงานยืนยันรับ ใช้ปุ่มจบงานไม่ได้";
      if (task.requiresUpload) return "งานอัปโหลดเอกสารจบได้เมื่อ HR อนุมัติเอกสารแล้ว";
      return status === "in_progress" ? null : "จบงานได้เฉพาะงานที่กำลังดำเนินการ";
    case "skip":
      if (
        !isAssignee(task, actor) &&
        !(actor.role === "owner" && actor.team === "HR")
      )
        return "คุณไม่มีสิทธิ์ทำรายการนี้";
      if (task.mandatory) return "งานบังคับข้ามไม่ได้";
      return isClosed(task) ? "งานนี้จบหรือถูกข้ามไปแล้ว" : null;
    case "ready_for_pickup":
      if (!isAssignee(task, actor)) return "คุณไม่มีสิทธิ์ทำรายการนี้";
      if (!handover) return "งานนี้ไม่ใช่งานส่งมอบ";
      return status === "in_progress" || status === "issue_reported"
        ? null
        : "ลงนัดรับได้เฉพาะงานที่กำลังดำเนินการหรือมีการแจ้งปัญหา";
    case "receive":
    case "report_issue":
      if (!isPlanOwner(task, actor)) return "คุณไม่มีสิทธิ์ทำรายการนี้";
      if (!handover) return "งานนี้ไม่ใช่งานส่งมอบ";
      if (!plan?.checkedInAt) return "กรุณารายงานตัวก่อนยืนยันรับหรือแจ้งปัญหา";
      return status === "ready_for_pickup" ? null : "ทีมยังไม่ได้ลงนัดรับของรายการนี้";
  }
}
/** ทำคำสั่งนี้ได้หรือไม่ (ใช้ซ่อน/แสดงปุ่ม) */
export const can = (
  task: PlanTask,
  command: Command,
  actor: Actor,
  plan?: PlanInfo,
) => check(task, command, actor, plan) === null;

const nextStatusOf: Record<Command, TaskStatus> = {
  start: "in_progress",
  complete: "done",
  skip: "skipped",
  ready_for_pickup: "ready_for_pickup",
  receive: "received",
  report_issue: "issue_reported",
};
/** สถานะถัดไป หรือ null ถ้าทำไม่ได้ (ใช้ร่วมกับโค้ดเดิม) */
export function nextStatus(
  task: PlanTask,
  command: Command,
  actor: Actor,
  plan?: PlanInfo,
): TaskStatus | null {
  return can(task, command, actor, plan) ? nextStatusOf[command] : null;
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
    Array.isArray(d?.plans) &&
    Array.isArray(d?.evaluations) &&
    d.tasks.every(
      (t) =>
        typeof t?.id === "string" &&
        typeof t?.status === "string" &&
        Array.isArray(t?.history),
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
export function usePlan(employeeId: string): PlanInfo {
  const { plans } = useOnboarding();
  return (
    plans.find((p) => p.employeeId === employeeId) ?? {
      employeeId,
      checkedInAt: null,
      pdpaAcceptedAt: null,
    }
  );
}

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
const event = (
  by: string,
  action: TaskEvent["action"],
  note?: string,
): TaskEvent => ({
  at: now(),
  by,
  action,
  ...(note?.trim() ? { note: note.trim() } : {}),
});
const planOf = (employeeId: string) =>
  state.plans.find((p) => p.employeeId === employeeId);
function updateTask(
  taskId: string,
  change: (t: PlanTask) => PlanTask,
): PlanTask[] {
  return state.tasks.map((t) => (t.id === taskId ? change(t) : t));
}

export function resetDemo() {
  try {
    localStorage.removeItem(key);
  } catch {}
  state = seed;
  emit();
}

// ---------- งาน ----------

const historyOf: Record<Command, TaskEvent["action"]> = {
  start: "task_started",
  complete: "task_completed",
  skip: "task_skipped",
  ready_for_pickup: "handover_scheduled",
  receive: "handover_received",
  report_issue: "issue_reported",
};

/**
 * ทำคำสั่งกับงาน
 * - ready_for_pickup ต้องมี options.appointmentAt และ options.pickupLocation
 * - report_issue ต้องมี options.reason
 * - skip รับ options.reason (ไม่บังคับ)
 */
export async function applyAction(
  taskId: string,
  command: Command,
  actor: Actor,
  options: {
    appointmentAt?: string;
    pickupLocation?: string;
    reason?: string;
  } = {},
): Promise<string | null> {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return "คุณไม่มีสิทธิ์ทำรายการนี้";
  // ยืนยันรับซ้ำไม่ถือเป็นข้อผิดพลาด (HandoverService.ReceiveAsync)
  if (command === "receive" && task.status === "received") return null;
  const error = check(task, command, actor, planOf(task.employeeId));
  if (error) return error;

  let handover = task.handover;
  let note: string | undefined;
  if (command === "ready_for_pickup") {
    if (!options.appointmentAt) return "กรุณาระบุวันเวลานัดรับ";
    if (!options.pickupLocation?.trim()) return "กรุณาระบุจุดรับของ";
    handover = {
      appointmentAt: options.appointmentAt,
      pickupLocation: options.pickupLocation.trim(),
      issueNote: null,
    };
    note = `นัดรับ ${handover.pickupLocation}`;
  }
  if (command === "report_issue") {
    if (!options.reason?.trim()) return "กรุณาระบุปัญหาที่พบ";
    handover = {
      appointmentAt: handover?.appointmentAt ?? null,
      pickupLocation: handover?.pickupLocation ?? null,
      issueNote: options.reason.trim(),
    };
    note = options.reason;
  }
  if (command === "skip") note = options.reason;

  return commit({
    ...state,
    tasks: updateTask(taskId, (t) => ({
      ...t,
      status: nextStatusOf[command],
      ...(handover ? { handover } : {}),
      history: [...t.history, event(actor.name, historyOf[command], note)],
    })),
  });
}

/** POST /api/me/check-in · กดซ้ำได้เวลาเดิม */
export async function checkIn(actor: Actor): Promise<string | null> {
  if (actor.role !== "employee") return "คุณไม่มีสิทธิ์ทำรายการนี้";
  const plan = planOf(actor.employeeId);
  if (!plan) return "ไม่มีแผนที่กำลังดำเนินการสำหรับรายงานตัว";
  if (plan.checkedInAt) return null;
  return commit({
    ...state,
    plans: state.plans.map((p) =>
      p.employeeId === actor.employeeId ? { ...p, checkedInAt: now() } : p,
    ),
  });
}

/** POST /api/me/pdpa-accept · ต้องทำก่อนอัปโหลดเอกสาร */
export async function acceptPdpa(actor: Actor): Promise<string | null> {
  if (actor.role !== "employee") return "คุณไม่มีสิทธิ์ทำรายการนี้";
  const plan = planOf(actor.employeeId);
  if (!plan || plan.pdpaAcceptedAt) return null;
  return commit({
    ...state,
    plans: state.plans.map((p) =>
      p.employeeId === actor.employeeId ? { ...p, pdpaAcceptedAt: now() } : p,
    ),
  });
}

// ---------- เพิ่ม/ลบงาน (หัวหน้างาน) ----------

export type NewTask = {
  title: string;
  detail: string;
  phase: PhaseId;
  due: string;
  /** self = พนักงานทำ (new_hire), action = หัวหน้างานทำ (manager) */
  kind: "self" | "action";
};
const isManagerOf = (employeeId: string, actor: Actor) =>
  actor.role === "owner" &&
  actor.team === "Manager" &&
  (!actor.managerId ||
    employees.find((e) => e.id === employeeId)?.manager.id === actor.managerId);

/** POST /api/plans/{id}/tasks · หัวหน้าเพิ่มได้เฉพาะงานเสริม (ไม่บังคับ) */
export async function addTeamTask(
  employeeId: string,
  input: NewTask,
  actor: Actor,
): Promise<string | null> {
  if (!isManagerOf(employeeId, actor)) return "คุณไม่มีสิทธิ์ทำรายการนี้";
  const title = input.title.trim();
  if (!title) return "กรุณาใส่ชื่องาน";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.due)) return "กรุณาเลือกวันครบกำหนด";
  const plan = state.tasks.filter((t) => t.employeeId === employeeId);
  if (plan.some((t) => t.title === title)) return "มีงานชื่อนี้ในแผนแล้ว";
  const taskCode = `TEAM_${Date.now()}`;
  const task: PlanTask = {
    id: `${employeeId}-${taskCode}`,
    employeeId,
    taskCode,
    title,
    ...(input.detail.trim() ? { detail: input.detail.trim() } : {}),
    phase: input.phase,
    owner: input.kind === "self" ? "Employee" : "Manager",
    kind: input.kind,
    mandatory: false,
    due: input.due,
    status: "todo",
    history: [event(actor.name, "plan_task_added")],
    allowManagerEdit: true,
    createdBy: actor.name,
  };
  return commit({ ...state, tasks: [...state.tasks, task] });
}

/** ลบได้เฉพาะงานเสริมที่หัวหน้าแก้ได้ และยังไม่เสร็จ (PlanTaskEditor.DeleteTaskAsync) */
export function canRemove(task: PlanTask) {
  return (
    !task.mandatory &&
    !!task.allowManagerEdit &&
    task.status !== "done" &&
    task.status !== "received"
  );
}
/** DELETE /api/plans/{id}/tasks/{taskId}?reason= · ต้องมีเหตุผล */
export async function removeTeamTask(
  taskId: string,
  reason: string,
  actor: Actor,
): Promise<string | null> {
  if (!reason.trim()) return "กรุณาระบุเหตุผลการลบงาน";
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return "ไม่พบงานที่ต้องการลบ";
  if (!isManagerOf(task.employeeId, actor)) return "คุณไม่มีสิทธิ์ทำรายการนี้";
  if (task.mandatory) return "ไม่สามารถลบงานบังคับในแผนที่กำลังใช้งานอยู่ได้";
  if (!task.allowManagerEdit) return "หัวหน้างานลบได้เฉพาะงานเสริมที่ได้รับอนุญาตเท่านั้น";
  if (task.status === "done" || task.status === "received")
    return "ไม่สามารถลบงานที่ดำเนินการเสร็จแล้วได้";
  return commit({
    ...state,
    tasks: state.tasks.filter((t) => t.id !== taskId),
  });
}

// ---------- เอกสาร ----------

export const docRules = {
  types: ["application/pdf", "image/jpeg", "image/png"],
  accept: ".pdf,.jpg,.jpeg,.png",
  maxBytes: 10 * 1024 * 1024,
};
/** ตรวจชนิดและขนาดไฟล์ คืนข้อความผิดพลาด หรือ null ถ้าใช้ได้ */
export function checkFile(file: { size: number; type: string }) {
  if (!docRules.types.includes(file.type))
    return "อนุญาตเฉพาะไฟล์ pdf, jpg หรือ png";
  if (file.size > docRules.maxBytes) return "ไฟล์ต้องมีขนาดไม่เกิน 10 MB";
  return null;
}
/** อัปโหลดได้เมื่อยังไม่มีไฟล์รอตรวจหรือผ่านแล้ว */
export function canUpload(task: PlanTask) {
  const last = task.documents?.at(-1);
  return (
    !!task.requiresUpload &&
    !isClosed(task) &&
    last?.status !== "uploaded" &&
    last?.status !== "approved"
  );
}
/**
 * POST /api/me/documents (multipart taskId, file)
 * ระบบสาธิตเก็บเฉพาะชื่อและขนาดไฟล์ · อัปโหลดแล้วงานเป็น in_progress และรอ HR ตรวจ
 */
export async function uploadDocument(
  taskId: string,
  file: { name: string; size: number; type: string },
  actor: Actor,
): Promise<string | null> {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task || !isPlanOwner(task, actor)) return "คุณไม่มีสิทธิ์ทำรายการนี้";
  if (!task.requiresUpload) return "งานนี้ไม่ได้ให้อัปโหลดเอกสาร";
  if (!planOf(task.employeeId)?.pdpaAcceptedAt)
    return "กรุณายอมรับข้อความยินยอม PDPA ก่อนส่งเอกสาร";
  if (isClosed(task)) return "งานนี้จบแล้ว ไม่ต้องส่งเอกสารเพิ่ม";
  if (!canUpload(task)) return "มีเอกสารที่รอ HR ตรวจอยู่แล้ว";
  const fileError = checkFile(file);
  if (fileError) return fileError;
  const at = now();
  const count = task.documents?.length ?? 0;
  return commit({
    ...state,
    tasks: updateTask(taskId, (t) => ({
      ...t,
      status:
        t.status === "todo" || t.status === "issue_reported"
          ? "in_progress"
          : t.status,
      documents: [
        ...(t.documents ?? []),
        {
          id: `${t.id}-${count + 1}`,
          fileName: file.name,
          size: file.size,
          at,
          status: "uploaded",
        },
      ],
      history: [
        ...t.history,
        event(actor.name, "document_uploaded", file.name),
      ],
    })),
  });
}

/**
 * สำหรับหน้า HR (คนที่ 1): POST /api/documents/{id}/review
 * อนุมัติแล้วงานเอกสารจบเอง · ตีกลับต้องมีเหตุผล
 */
export async function reviewDocument(
  taskId: string,
  approve: boolean,
  reviewer: string,
  reason?: string,
): Promise<string | null> {
  const task = state.tasks.find((t) => t.id === taskId);
  const last = task?.documents?.at(-1);
  if (!task || !last) return "ไม่พบเอกสาร";
  if (last.status !== "uploaded") return "เอกสารนี้ตรวจไปแล้ว";
  if (!approve && !reason?.trim()) return "กรุณาระบุเหตุผลที่ให้ส่งใหม่";
  return commit({
    ...state,
    tasks: updateTask(taskId, (t) => ({
      ...t,
      status: approve ? "done" : t.status,
      documents: (t.documents ?? []).map((d) =>
        d.id === last.id
          ? {
              ...d,
              status: approve ? "approved" : "rejected",
              ...(approve ? {} : { rejectReason: reason?.trim() }),
            }
          : d,
      ),
      history: [
        ...t.history,
        event(
          reviewer,
          approve ? "document_approved" : "document_rejected",
          approve ? undefined : reason,
        ),
      ],
    })),
  });
}

// ---------- ประเมินทดลองงาน ----------

export type EvaluationInput = {
  criteria: Criterion[];
  result: ProbationResult | "";
  extendDays?: number;
  comment: string;
};
/** POST /api/plans/{id}/probation · หัวหน้าของแผนเท่านั้น แล้วรอ HR ยืนยัน */
export async function submitEvaluation(
  employeeId: string,
  input: EvaluationInput,
  actor: Actor,
): Promise<string | null> {
  if (!isManagerOf(employeeId, actor)) return "เฉพาะหัวหน้าของแผนนี้เท่านั้น";
  if (
    input.criteria.length !== criteria.length ||
    input.criteria.some((c) => !c.name.trim())
  )
    return `ต้องประเมินให้ครบ ${criteria.length} หัวข้อ`;
  if (!input.result) return "กรุณาระบุผลประเมิน pass, fail หรือ extend";
  if (input.result === "extend" && !(input.extendDays && input.extendDays > 0))
    return "การขยายเวลาต้องระบุจำนวนวันมากกว่า 0";
  const previous = state.evaluations.filter((e) => e.employeeId === employeeId);
  if (previous.some((e) => !e.confirmedAt)) return "มีผลประเมินที่รอ HR ยืนยันอยู่แล้ว";
  if (previous.some((e) => e.confirmedAt && e.result !== "extend"))
    return "HR ยืนยันผลประเมินของแผนนี้แล้ว";
  const evaluation: Evaluation = {
    employeeId,
    round: previous.length + 1,
    criteria: input.criteria.map((c) => ({
      name: c.name,
      ...(c.score ? { score: c.score } : {}),
      ...(c.comment?.trim() ? { comment: c.comment.trim() } : {}),
    })),
    result: input.result,
    ...(input.result === "extend" ? { extendDays: input.extendDays } : {}),
    ...(input.comment.trim() ? { comment: input.comment.trim() } : {}),
    by: actor.name,
    at: now(),
  };
  return commit({ ...state, evaluations: [...state.evaluations, evaluation] });
}

/**
 * สำหรับหน้า HR (คนที่ 1): POST /api/plans/{id}/probation/{evalId}/confirm
 * ผ่าน/ไม่ผ่าน = ปิดงานช่วงทดลองงานที่ค้าง · ขยายเวลา = เลื่อนวันครบกำหนด (ProbationService.ConfirmAsync)
 */
export async function confirmEvaluation(
  employeeId: string,
): Promise<string | null> {
  const pending = state.evaluations.find(
    (e) => e.employeeId === employeeId && !e.confirmedAt,
  );
  if (!pending) return "ไม่พบผลประเมินของแผนนี้";
  return commit({
    ...state,
    tasks: state.tasks.map((t) => {
      if (t.employeeId !== employeeId || t.phase !== "probation" || isClosed(t))
        return t;
      if (pending.result === "extend")
        return { ...t, due: addDays(t.due, pending.extendDays ?? 0) };
      if (t.kind === "handover") return t;
      return {
        ...t,
        status: "done",
        history: [...t.history, event("มิน (HR)", "task_completed")],
      };
    }),
    evaluations: state.evaluations.map((e) =>
      e === pending ? { ...e, confirmedAt: now() } : e,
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
export const actionLabel: Record<TaskEvent["action"], string> = {
  task_started: "เริ่มดำเนินการ",
  task_completed: "ทำเสร็จแล้ว",
  task_skipped: "ข้ามงาน",
  handover_scheduled: "ลงนัดรับของ",
  handover_received: "ยืนยันรับแล้ว",
  issue_reported: "แจ้งปัญหา",
  document_uploaded: "อัปโหลดเอกสาร",
  document_approved: "HR อนุมัติเอกสาร",
  document_rejected: "HR ตีกลับเอกสาร",
  plan_task_added: "หัวหน้าเพิ่มงาน",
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
