"use client";
// รายชื่อพนักงานใหม่ฝั่ง HR โดยอ่านสถานะงานจากข้อมูลชุดเดียวกับหน้า /employee, /manager และ /team
// คนที่ยังไม่มีแผนใน src/mocks/onboarding.ts ยังใช้งานจำลองจาก src/mocks/hr.ts
import { useMemo } from "react";
import { type Hire, hires } from "@/mocks/hr";
import { isClosed, owners, type PlanTask } from "@/mocks/onboarding";
import { statusLabel, usePlanTasks } from "./onboarding";

export function mergeHires(tasks: PlanTask[]): Hire[] {
  return hires.map((h) => {
    // ความพร้อมก่อนเริ่มงานนับเฉพาะงานสองช่วงแรก
    const plan = tasks.filter(
      (t) =>
        t.employeeId === h.id &&
        (t.phase === "pre_boarding" || t.phase === "pre_start"),
    );
    if (!plan.length) return h;
    return {
      ...h,
      tasks: plan.map((t) => ({
        title: t.title,
        team: owners[t.owner],
        due: t.due,
        done: isClosed(t),
        issue: t.status === "issue_reported",
        ...(isClosed(t) || t.status === "todo"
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
