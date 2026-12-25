"use client";
// รายชื่อพนักงานใหม่ฝั่ง HR โดยอ่านสถานะงานจากข้อมูลชุดเดียวกับหน้า /employee, /manager และ /team
// คนที่ยังไม่มีแผนใน src/mocks/onboarding.ts ยังใช้งานจำลองจาก src/mocks/hr.ts
import { useMemo } from "react";
import { type Hire, hires } from "@/mocks/hr";
import { isClosed, isReady, owners, type PlanTask } from "@/mocks/onboarding";
import { statusLabel, usePlanTasks } from "./onboarding";

export function mergeHires(tasks: PlanTask[]): Hire[] {
  return hires.map((h) => {
    // ความพร้อมก่อนเริ่มงาน: งานสองช่วงแรก และงานที่ขวางวันแรก (is_blocking) เช่น รับโน้ตบุ๊ก
    const plan = tasks.filter(
      (t) =>
        t.employeeId === h.id &&
        t.owner !== "System" &&
        (t.phase === "pre_boarding" || t.phase === "pre_start" || t.blocking),
    );
    if (!plan.length) return h;
    return {
      ...h,
      tasks: plan.map((t) => ({
        title: t.title,
        team: owners[t.owner],
        due: t.due,
        // งานส่งมอบที่ลงนัดแล้วถือว่าทีมพร้อมและไม่นับเกินกำหนด (DashboardQueries.IsReady / IsOverdue)
        done: isClosed(t) || isReady(t),
        issue: t.status === "issue_reported",
        ...(isClosed(t) || t.status === "todo" || t.status === "in_progress"
          ? {}
          : { note: statusLabel[t.status] }),
      })),
    };
  });
}

export function useHires() {
  const tasks = usePlanTasks();
  return useMemo(() => mergeHires(tasks), [tasks]);
}
