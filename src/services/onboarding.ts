"use client";
// ที่เก็บสถานะ Onboarding ของทุกหน้า มีสองโหมด (src/lib/dataSource.ts)
// - ข้อมูลจำลอง: เก็บใน localStorage ให้หน้า /employee, /manager, /team และ /hr เห็นสถานะเดียวกัน (รวมถึงข้ามแท็บ)
// - api: โหลดและสั่งงานผ่าน Backend จริงใน services/api.ts โดยแต่ละหน้าเห็นเฉพาะข้อมูลที่ Backend ให้สิทธิ์
//
// กฎทั้งหมดเลียนแบบ Backend (c2c_backend_onboarding) เพื่อให้ต่อ API แล้วพฤติกรรมเหมือนเดิม
// - เปลี่ยนสถานะ: Onboarding.Domain/Entities/PlanTask.cs
// - สิทธิ์/รายงานตัว/นัดรับ: Onboarding.Application/Tasks/HandoverService.cs, TaskAccess.cs
// - เอกสาร: Documents/DocumentReviewService.cs · เพิ่ม/ลบงาน: Plans/PlanTaskEditor.cs
// - ประเมินทดลองงาน: Probation/ProbationService.cs
// ฟังก์ชันที่เปลี่ยนข้อมูลเป็น async และคืนข้อความผิดพลาด (ภาษาไทยเหมือน ProblemDetails.detail) หรือ null

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { apiMode, ssoMode, today } from "@/lib/dataSource";
import type { Hire } from "@/mocks/hr";
import {
  addDays,
  type Benefit,
  type Blocked,
  benefitsFor,
  blockedText,
  type Checkpoint,
  type Criterion,
  checkpoints,
  criteria,
  type Employee,
  type Evaluation,
  employees,
  type Focus,
  isClosed,
  managers,
  type Owner,
  type People,
  type PhaseId,
  type PlanInfo,
  type PlanTask,
  type ProbationResult,
  type ProgressReview,
  probationDays,
  probationDue,
  probationLength,
  type ReviewScore,
  seedPlans,
  seedReviews,
  seedTasks,
  supportStaff,
  type TaskEvent,
  type TaskStatus,
} from "@/mocks/onboarding";
import {
  ApiError,
  loadMe,
  loadView,
  logout,
  type Me,
  type Sender,
  send,
  setOpenHire,
  type View,
} from "./api";

// เปลี่ยนเลขเมื่อข้อมูลตั้งต้นเปลี่ยน ข้อมูลเก่าในเบราว์เซอร์จะถูกแทนด้วยชุดใหม่
const key = "firstday.onboarding.demo.v7";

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
  /** ประเมินระหว่างทางรอบวันที่ 45/90 และประเมินตัวเอง */
  reviews: ProgressReview[];
  people: People;
  /** มีค่าเมื่อโหลดจาก Backend เท่านั้น */
  hires?: Hire[];
  benefits?: Benefit[];
  signedIn?: boolean;
};
const people: People = { employees, managers, supportStaff };
const seed: State = {
  tasks: seedTasks,
  plans: seedPlans,
  evaluations: [],
  reviews: seedReviews,
  people,
};

// ---------- สิทธิ์และกติกาเปลี่ยนสถานะ ----------

/** ผู้รับงาน (TaskAccess.IsAssigneeAsync) */
export function isAssignee(task: PlanTask, actor: Actor) {
  if (actor.role === "employee")
    return task.owner === "Employee" && task.employeeId === actor.employeeId;
  if (actor.team !== task.owner || task.owner === "Employee") return false;
  if (task.owner === "Manager" && actor.managerId) {
    const e = state.people.employees.find((x) => x.id === task.employeeId);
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

const initial: State = apiMode
  ? {
      tasks: [],
      plans: [],
      evaluations: [],
      reviews: [],
      people: { employees: [], managers: [], supportStaff },
      hires: [],
      benefits: [],
    }
  : seed;
let state: State = initial;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

// localStorage เก็บเฉพาะสถานะ ไม่เก็บรายชื่อคน
function isState(data: unknown): data is Omit<State, "people"> {
  const d = data as State | null;
  return (
    Array.isArray(d?.tasks) &&
    Array.isArray(d?.plans) &&
    Array.isArray(d?.evaluations) &&
    Array.isArray(d?.reviews) &&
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
  if (apiMode) return;
  try {
    const raw = localStorage.getItem(key);
    const data = raw ? JSON.parse(raw) : null;
    state = isState(data) ? { ...data, people } : seed;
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
const getServerSnapshot = () => initial;

export function useOnboarding() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
export const usePlanTasks = () => useOnboarding().tasks;
export const usePeople = () => useOnboarding().people;
/** GET /api/me/benefits: เฉพาะสิทธิ์ที่มีกฎรองรับตามประเภทการจ้าง */
export function useBenefits(employeeId: string): Benefit[] {
  const { benefits, people } = useOnboarding();
  const me = people.employees.find((e) => e.id === employeeId);
  return benefits ?? (me ? benefitsFor(me, today) : []);
}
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
    const { tasks, plans, evaluations, reviews } = next;
    localStorage.setItem(
      key,
      JSON.stringify({ tasks, plans, evaluations, reviews }),
    );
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

// ---------- โหลดจาก Backend (เฉพาะโหมด api) ----------

type Remote = { ready: boolean; error: string | null };
const localRemote: Remote = { ready: true, error: null };
const waiting: Remote = { ready: false, error: null };
/** มุมมองของข้อมูลที่อยู่ใน store ตอนนี้ */
let loadedView: View | null = null;
let remote: Remote = apiMode ? waiting : localRemote;
let view: View | null = null;
let turn = 0;
const setRemote = (next: Remote) => {
  if (next.ready === remote.ready && next.error === remote.error) return;
  remote = next;
  emit();
};
/** โหลดข้อมูลของมุมมองปัจจุบันใหม่ ผลที่มาช้ากว่าการสลับมุมมองจะถูกทิ้ง */
export async function refresh() {
  if (!apiMode || !view) return;
  turn += 1;
  const mine = turn;
  try {
    const next = await loadView(view, viewer);
    if (mine !== turn) return;
    state = next;
    remote = localRemote;
    loadedView = view;
    emit();
  } catch (e) {
    if (mine !== turn) return;
    setRemote({ ready: remote.ready, error: messageOf(e) });
  }
}
const messageOf = (e: unknown) =>
  e instanceof ApiError ? e.message : "เกิดข้อผิดพลาด กรุณาลองใหม่";
/** ส่งคำสั่งไป Backend แล้วโหลดสถานะล่าสุดกลับมา */
async function remoteCommand(
  work: () => Promise<unknown>,
): Promise<string | null> {
  try {
    await work();
  } catch (e) {
    return messageOf(e);
  }
  await refresh();
  return null;
}
const senderOf = (actor: Actor): Sender =>
  actor.role === "owner"
    ? { role: "owner", team: actor.team, managerId: actor.managerId }
    : { role: "employee", employeeId: actor.employeeId };

export function useRemote(forView: View): Remote {
  const current = useSyncExternalStore(
    subscribe,
    () => remote,
    () => (apiMode ? waiting : localRemote),
  );
  // เพิ่งสลับมุมมอง ข้อมูลใน store ยังเป็นของมุมมองเดิม
  return apiMode && current.ready && loadedView !== forView ? waiting : current;
}
/** โครงหน้าเรียกครั้งเดียว: โหลดเมื่อเปิดหน้า สลับคน กลับมาที่แท็บ และทุก 8 วินาที */
export function useView(next: View) {
  const { employeeId, managerId, supportId } = useViewer();
  const who = {
    employee: employeeId,
    manager: managerId,
    team: supportId,
    hr: "",
  }[next];
  // biome-ignore lint/correctness/useExhaustiveDependencies: who เปลี่ยนเมื่อสลับผู้ใช้ ต้องโหลดใหม่
  useEffect(() => {
    if (!apiMode) return;
    view = next;
    setRemote(waiting);
    refresh();
    const again = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = setInterval(again, 8000);
    window.addEventListener("focus", again);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", again);
    };
  }, [next, who]);
}
/** HR เปิดดูพนักงานหนึ่งคน: โหลดเอกสารและผลประเมินของคนนั้นเพิ่ม */
export function useOpenHire(id: string | null) {
  useEffect(() => {
    if (!apiMode) return;
    setOpenHire(id);
    if (id) refresh();
  }, [id]);
}
/** ผู้ใช้ที่เข้าระบบอยู่ · null เมื่อยังไม่รู้หรือไม่ได้เปิด SSO */
export function useMe(): Me | null {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    // ยังไม่เข้าระบบ: DataGate แจ้งผู้ใช้อยู่แล้ว
    if (ssoMode) loadMe().then(setMe, () => {});
  }, []);
  return me;
}
/** ออกจากระบบ · โหมด SSO ให้ Backend พาไปจบ session ที่ Authentik ด้วย */
export function useLogout() {
  return useCallback(async () => {
    if (ssoMode) {
      window.location.assign("/api/auth/sso-logout");
      return;
    }
    const message = await remoteCommand(logout);
    if (!message) window.location.assign("/");
  }, []);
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
    /** งานเปิดบัญชีของ IT ระบุอีเมลบริษัทของพนักงานได้ */
    companyEmail?: string;
  } = {},
): Promise<string | null> {
  if (apiMode)
    return remoteCommand(() =>
      send.task(taskId, command, senderOf(actor), options),
    );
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

  const status = nextStatusOf[command];
  return commit({
    ...state,
    tasks: updateTask(taskId, (t) => ({
      ...t,
      status,
      ...(handover ? { handover } : {}),
      // จบงานแล้วสถานะติดหายเอง
      ...(isClosed({ status }) ? { blocked: null } : {}),
      history: [...t.history, event(actor.name, historyOf[command], note)],
    })),
  });
}

// ---------- งานติด ----------

/** แจ้งงานติดได้: ผู้รับผิดชอบงาน งานยังไม่จบ และยังไม่ได้แจ้งไว้ */
export function canBlock(task: PlanTask, actor: Actor) {
  return isAssignee(task, actor) && !isClosed(task) && !task.blocked;
}
/** ปลดได้: ผู้รับผิดชอบงานที่กำลังติดอยู่ */
export const canUnblock = (task: PlanTask, actor: Actor) =>
  isAssignee(task, actor) && !!task.blocked;

/**
 * POST /api/tasks/{id}/block { reason, waitingOnTeamCode? }
 * ต้องมีเหตุผล · แจ้งได้เฉพาะผู้รับผิดชอบงาน · HR เห็นคนนั้นในกลุ่ม "ต้องติดตาม"
 */
export async function blockTask(
  taskId: string,
  input: { reason: string; waitingOn: Owner | null },
  actor: Actor,
): Promise<string | null> {
  const reason = input.reason.trim();
  if (!reason) return "กรุณาระบุว่างานติดเพราะอะไร";
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task || !isAssignee(task, actor)) return "คุณไม่มีสิทธิ์ทำรายการนี้";
  if (isClosed(task)) return "งานนี้จบแล้ว แจ้งว่าติดไม่ได้";
  if (task.blocked) return "งานนี้แจ้งว่าติดไว้แล้ว";
  if (apiMode)
    return remoteCommand(() =>
      send.block(taskId, reason, input.waitingOn, senderOf(actor)),
    );
  const blocked: Blocked = {
    reason,
    waitingOn: input.waitingOn,
    at: now(),
    by: actor.name,
  };
  return commit({
    ...state,
    tasks: updateTask(taskId, (t) => ({
      ...t,
      blocked,
      history: [...t.history, event(actor.name, "task_blocked", reason)],
    })),
  });
}

/** POST /api/tasks/{id}/unblock */
export async function unblockTask(
  taskId: string,
  actor: Actor,
): Promise<string | null> {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task || !isAssignee(task, actor)) return "คุณไม่มีสิทธิ์ทำรายการนี้";
  if (!task.blocked) return null;
  if (apiMode)
    return remoteCommand(() => send.unblock(taskId, senderOf(actor)));
  return commit({
    ...state,
    tasks: updateTask(taskId, (t) => ({
      ...t,
      blocked: null,
      history: [...t.history, event(actor.name, "task_unblocked")],
    })),
  });
}

export { blockedText };

/** POST /api/me/check-in · กดซ้ำได้เวลาเดิม */
export async function checkIn(actor: Actor): Promise<string | null> {
  if (apiMode) return remoteCommand(() => send.checkIn(senderOf(actor)));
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
  if (apiMode) return remoteCommand(() => send.acceptPdpa(senderOf(actor)));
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
    state.people.employees.find((e) => e.id === employeeId)?.manager.id ===
      actor.managerId);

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
  if (apiMode)
    return remoteCommand(() =>
      send.addTask(
        employeeId,
        {
          title,
          description: input.detail.trim() || undefined,
          stage: input.phase,
          assigneeType: input.kind === "self" ? "new_hire" : "manager",
          dueDate: input.due,
        },
        senderOf(actor),
      ),
    );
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
  if (apiMode)
    return remoteCommand(() =>
      send.removeTask(task.employeeId, taskId, reason.trim(), senderOf(actor)),
    );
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
 * โหมดข้อมูลจำลองเก็บเฉพาะชื่อและขนาดไฟล์ · อัปโหลดแล้วงานเป็น in_progress และรอ HR ตรวจ
 */
export async function uploadDocument(
  taskId: string,
  file: File,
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
  if (apiMode)
    return remoteCommand(() => send.upload(taskId, file, senderOf(actor)));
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
  if (apiMode)
    return remoteCommand(() => send.review(last.id, approve, reason?.trim()));
  return commit({
    ...state,
    tasks: updateTask(taskId, (t) => ({
      ...t,
      status: approve ? "done" : t.status,
      ...(approve ? { blocked: null } : {}),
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

/** GET /api/documents/{id}/download-url · เปิดไฟล์ที่พนักงานส่งในแท็บใหม่ (เฉพาะโหมด api) */
export async function openDocument(documentId: string): Promise<string | null> {
  // เปิดแท็บก่อนรอ API เพราะเบราว์เซอร์บล็อกหน้าต่างที่เปิดหลังรอ
  const tab = window.open("", "_blank");
  try {
    const url = await send.documentUrl(documentId);
    if (tab) {
      tab.opener = null;
      tab.location.replace(url);
    }
    return tab ? null : "เบราว์เซอร์บล็อกหน้าต่างใหม่ กรุณาอนุญาตแล้วลองอีกครั้ง";
  } catch (e) {
    tab?.close();
    return messageOf(e);
  }
}

/** PATCH /api/plans/{id} · หัวหน้าระบุพี่เลี้ยงของลูกทีม (เฉพาะโหมด api) */
export async function setBuddy(
  employeeId: string,
  buddy: { name: string; email: string; position: string },
  actor: Actor,
): Promise<string | null> {
  if (!buddy.name.trim() || !buddy.email.trim())
    return "กรุณาใส่ชื่อและอีเมลของพี่เลี้ยง";
  return remoteCommand(() =>
    send.buddy(
      employeeId,
      {
        buddyName: buddy.name.trim(),
        buddyEmail: buddy.email.trim(),
        buddyPosition: buddy.position.trim(),
      },
      senderOf(actor),
    ),
  );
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
  // รอบตัดสินผลต้องมีคะแนนครบทุกหัวข้อ (TEAM_PLAN งาน B5)
  if (input.criteria.some((c) => !c.score))
    return `รอบตัดสินผลต้องให้คะแนนครบ ${criteria.length} หัวข้อ`;
  if (!input.result) return "กรุณาระบุผลประเมิน pass, fail หรือ extend";
  if (input.result === "extend" && !(input.extendDays && input.extendDays > 0))
    return "การขยายเวลาต้องระบุจำนวนวันมากกว่า 0";
  const previous = state.evaluations.filter((e) => e.employeeId === employeeId);
  if (previous.some((e) => !e.confirmed)) return "มีผลประเมินที่รอ HR ยืนยันอยู่แล้ว";
  if (previous.some((e) => e.confirmed && e.result !== "extend"))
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
  if (apiMode) {
    const start =
      state.people.employees.find((e) => e.id === employeeId)?.start ?? today;
    return remoteCommand(() =>
      send.evaluate(evaluation, start, senderOf(actor)),
    );
  }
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
    (e) => e.employeeId === employeeId && !e.confirmed,
  );
  if (!pending) return "ไม่พบผลประเมินของแผนนี้";
  if (apiMode) return remoteCommand(() => send.confirmEvaluation(employeeId));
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
      e === pending ? { ...e, confirmed: true, confirmedAt: now() } : e,
    ),
  });
}

// ---------- ประเมินระหว่างทาง วันที่ 45 / 90 (TEAM_PLAN งาน B4, G4–G6) ----------

/** วันครบกำหนดของรอบ: รอบ 45/90 นับจากวันเริ่มงาน (วันเริ่มงาน = วันที่ 1) รอบตัดสินใช้วันครบทดลองงาน */
export function checkpointDue(
  e: Employee,
  checkpoint: Checkpoint,
  evaluations: Evaluation[],
) {
  if (checkpoint === "final") return probationDue(e, evaluations);
  const day = checkpoints.find((c) => c.id === checkpoint)?.day ?? 1;
  return addDays(e.start, day - 1);
}
/** เปิดให้ประเมินล่วงหน้า 14 วันก่อนครบกำหนดของรอบ (เตือนก่อน 7 วันตามงาน B6) */
export const reviewOpensOn = (due: string) => addDays(due, -14);

export type ReviewInput = {
  criteria: { name: string; score?: number; evidence?: string }[];
  focus: Focus[];
};
/** ตรวจคะแนน: ครบ 4 หัวข้อ คะแนน 1–5 · หัวหน้าต้องมีตัวอย่างงานจริงทุกหัวข้อ */
function checkScores(
  input: ReviewInput,
  needEvidence: boolean,
): ReviewScore[] | string {
  if (
    input.criteria.length !== criteria.length ||
    input.criteria.some((c) => !c.score || c.score < 1 || c.score > 5)
  )
    return `ต้องให้คะแนนครบ ${criteria.length} หัวข้อ`;
  if (needEvidence && input.criteria.some((c) => !c.evidence?.trim()))
    return "ใส่ตัวอย่างงานจริงให้ครบทุกหัวข้อ";
  return input.criteria.map((c) => ({
    name: c.name,
    score: c.score ?? 0,
    ...(c.evidence?.trim() ? { evidence: c.evidence.trim() } : {}),
  }));
}
const reviewed = (
  employeeId: string,
  checkpoint: Checkpoint,
  reviewer: ProgressReview["reviewer"],
) =>
  state.reviews.some(
    (r) =>
      r.employeeId === employeeId &&
      r.checkpoint === checkpoint &&
      r.reviewer === reviewer,
  );

/**
 * POST /api/plans/{id}/progress-reviews · หัวหน้าของแผนประเมินรอบวันที่ 45 หรือ 90
 * ต้องมีคะแนนและตัวอย่างงานจริงทุกหัวข้อ · ส่งซ้ำรอบเดิมไม่ได้
 */
export async function submitProgressReview(
  employeeId: string,
  checkpoint: Exclude<Checkpoint, "final">,
  input: ReviewInput,
  actor: Actor,
): Promise<string | null> {
  if (!isManagerOf(employeeId, actor)) return "เฉพาะหัวหน้าของแผนนี้เท่านั้น";
  if (reviewed(employeeId, checkpoint, "manager")) return "ส่งผลประเมินรอบนี้ไปแล้ว";
  const scores = checkScores(input, true);
  if (typeof scores === "string") return scores;
  const focus = input.focus
    .map((f) => ({
      criterion: f.criterion,
      action: f.action.trim(),
      helper: f.helper.trim(),
    }))
    .filter((f) => f.action);
  if (apiMode)
    return remoteCommand(() =>
      send.progressReview(
        employeeId,
        { checkpoint, criteria: scores, focus },
        senderOf(actor),
      ),
    );
  const review: ProgressReview = {
    employeeId,
    checkpoint,
    reviewer: "manager",
    criteria: scores,
    ...(focus.length ? { focus } : {}),
    by: actor.name,
    at: now(),
  };
  return commit({ ...state, reviews: [...state.reviews, review] });
}

/**
 * POST /api/me/progress-reviews · พนักงานประเมินตัวเองได้ทุกรอบ (รวมรอบตัดสินผล)
 * ให้คะแนนครบ 4 หัวข้อ ตัวอย่างงานไม่บังคับ · ส่งซ้ำรอบเดิมไม่ได้
 */
export async function submitSelfReview(
  checkpoint: Checkpoint,
  input: ReviewInput,
  actor: Actor,
): Promise<string | null> {
  if (actor.role !== "employee") return "เฉพาะพนักงานเจ้าของแผนเท่านั้น";
  if (reviewed(actor.employeeId, checkpoint, "self"))
    return "ส่งแบบประเมินตัวเองรอบนี้ไปแล้ว";
  const scores = checkScores(input, false);
  if (typeof scores === "string") return scores;
  if (apiMode)
    return remoteCommand(() =>
      send.selfReview({ checkpoint, criteria: scores }, senderOf(actor)),
    );
  const review: ProgressReview = {
    employeeId: actor.employeeId,
    checkpoint,
    reviewer: "self",
    criteria: scores,
    by: actor.name,
    at: now(),
  };
  return commit({ ...state, reviews: [...state.reviews, review] });
}

/**
 * ผลประเมินที่ผู้ดูแต่ละแบบเห็นได้ (TEAM_PLAN ข้อ 9)
 * - hr: ทุกรอบ
 * - manager: ของตัวเองทุกรอบ และผลประเมินตัวเองของพนักงานเฉพาะรอบที่หัวหน้าส่งของตัวเองแล้ว (ลดอคติ)
 * - employee: เฉพาะที่ตัวเองประเมิน
 */
export function visibleReviews(
  reviews: ProgressReview[],
  evaluations: Evaluation[],
  employeeId: string,
  viewer: "hr" | "manager" | "employee",
) {
  const mine = reviews.filter((r) => r.employeeId === employeeId);
  if (viewer === "hr") return mine;
  if (viewer === "employee") return mine.filter((r) => r.reviewer === "self");
  const managerDone = (c: Checkpoint) =>
    (c === "final" && evaluations.some((e) => e.employeeId === employeeId)) ||
    mine.some((r) => r.checkpoint === c && r.reviewer === "manager");
  return mine.filter(
    (r) => r.reviewer === "manager" || managerDone(r.checkpoint),
  );
}

/**
 * ผลตัดสินที่หัวหน้าส่งแล้วตามข้อมูลจาก Backend (GET /api/plans/{id}/progress) จึงเห็นได้ทุกเครื่อง
 * มีคะแนน ผู้ส่ง และเวลา แต่ Backend ยังไม่บอกว่าผ่าน ขยายเวลา หรือไม่ผ่าน
 */
export const sentDecision = (reviews: ProgressReview[], employeeId: string) =>
  reviews
    .filter(
      (r) =>
        r.employeeId === employeeId &&
        r.checkpoint === "final" &&
        r.reviewer === "manager",
    )
    .at(-1);
/** วันครบกำหนดเลื่อนเกินระยะทดลองงานปกติ = HR ยืนยันการขยายเวลาแล้ว อาจต้องประเมินรอบถัดไป */
export const wasExtended = (e: Employee) =>
  !!e.probationDue && probationLength(e, e.probationDue) > probationDays;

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
  plan_task_updated: "แก้ไขงาน",
  task_blocked: "แจ้งว่างานติด",
  task_unblocked: "แก้ปัญหาที่ติดแล้ว",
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
/** " เมื่อ …" หรือข้อความว่างเมื่อไม่มีเวลา */
export const whenTH = (iso?: string) => (iso ? ` เมื่อ ${timeTH(iso)}` : "");
