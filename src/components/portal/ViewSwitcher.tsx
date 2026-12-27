"use client";
// ตัวสลับมุมมอง ใช้ทั้งใน PortalShell และ HrShell เพื่อให้สลับไปมาได้ทุกหน้า
// - สาธิต: สลับได้ทุกมุมมอง
// - SSO: เฉพาะมุมมองตามบทบาทของผู้ใช้ (GET /api/auth/me) มีมุมมองเดียวก็ไม่แสดง
import { MenuItem, TextField } from "@mui/material";
import { usePathname, useRouter } from "next/navigation";
import { ssoMode } from "@/lib/dataSource";
import { type View, viewsOf } from "@/services/api";
import { useMe } from "@/services/onboarding";
import p from "./portal.module.css";

const allViews: { view: View; href: string; label: string; match?: string }[] =
  [
    { view: "employee", href: "/employee", label: "พนักงานใหม่" },
    { view: "manager", href: "/manager", label: "หัวหน้างาน" },
    { view: "team", href: "/team", label: "ฝ่ายสนับสนุน" },
    { view: "hr", href: "/hr/dashboard", label: "HR", match: "/hr" },
  ];
export const homeOf = (view: View) =>
  allViews.find((v) => v.view === view)?.href ?? "/";

export default function ViewSwitcher() {
  const path = usePathname();
  const router = useRouter();
  const me = useMe();
  const allowed = me ? viewsOf(me) : [];
  const views = ssoMode
    ? allViews.filter((v) => allowed.includes(v.view))
    : allViews;
  if (ssoMode && views.length < 2) return null;
  const current = views.find((v) => path.startsWith(v.match ?? v.href));
  // ไม่ใช้ Tooltip เพราะลอยทับหัวข้อหน้า ใส่คำว่า "มุมมอง" ในช่องแทน
  return (
    <TextField
      select
      size="small"
      value={current?.href ?? ""}
      onChange={(e) => router.push(e.target.value)}
      slotProps={{
        htmlInput: { "aria-label": "สลับมุมมอง" },
        select: {
          renderValue: (v) => (
            <>
              <span className={p.viewPrefix}>มุมมอง: </span>
              {views.find((x) => x.href === v)?.label}
            </>
          ),
        },
      }}
      className={p.switcher}
    >
      {views.map((v) => (
        <MenuItem key={v.href} value={v.href}>
          {v.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
