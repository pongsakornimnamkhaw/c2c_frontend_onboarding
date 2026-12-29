"use client";
// รายชื่อพนักงานใหม่ฝั่ง HR โดยอ่านสถานะงานจากข้อมูลชุดเดียวกับหน้า /employee, /manager และ /team
// โหมด api ใช้รายชื่อจาก GET /api/hr/new-hires แทน
// คนที่ยังไม่มีแผนใน src/mocks/onboarding.ts ยังใช้งานจำลองจาก src/mocks/hr.ts
import { useMemo } from "react";
import { type Hire, hires } from "@/mocks/hr";
import {
  blockedText,
  isClosed,
  isReady,
  owners,
  type PlanTask,
} from "@/mocks/onboarding";
import { useOnboarding } from "./onboarding";

/** ข้อความเสริมที่ HR ควรเห็นของงานที่ยังไม่เสร็จ */
function noteOf(t: PlanTask) {
  if (isClosed(t)) return undefined;
  if (t.status === "ready_for_pickup") return "พร้อมรับ รอพนักงานยืนยัน";
  if (t.status === "issue_reported") return "มีปัญหา";
  const doc = t.documents?.at(-1)?.status;
  if (doc === "uploaded") return "รอ HR ตรวจ";
  if (doc === "rejected") return "รอพนักงานส่งใหม่";
}

export function mergeHires(tasks: PlanTask[]): Hire[] {
  return hires.map((h) => {
    // ความพร้อมก่อนเริ่มงาน: งานสองช่วงแรก และงานที่ขวางวันแรก (is_blocking) เช่น รับโน้ตบุ๊ก
    // รวมงานช่วงหลังที่แจ้งว่าติดด้วย ให้ HR เห็นทุกงานที่ติด
    const plan = tasks.filter(
      (t) =>
        t.employeeId === h.id &&
        t.owner !== "System" &&
        (t.phase === "pre_boarding" ||
          t.phase === "pre_start" ||
          t.blocking ||
          (!!t.blocked && !isClosed(t))),
    );
    if (!plan.length) return h;
    return {
      ...h,
      tasks: plan.map((t) => ({
        title: t.title,
        team: owners[t.owner],
        due: t.due,
        // งานส่งมอบที่ลงนัดแล้วถือว่าทีมพร้อมและไม่นับเกินกำหนด (DashboardQueries.IsReady / IsOverdue)
        done: isClosed(t),
        ready: isReady(t),
        issue: t.status === "issue_reported",
        note: noteOf(t),
        ...(t.blocked && !isClosed(t) ? { blocked: blockedText(t) } : {}),
      })),
    };
  });
}

export function useHires() {
  const { tasks, hires: remote } = useOnboarding();
  return useMemo(() => remote ?? mergeHires(tasks), [tasks, remote]);
}
