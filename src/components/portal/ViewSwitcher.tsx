"use client";
// ตัวสลับมุมมองสำหรับการสาธิต ใช้ทั้งใน PortalShell และ HrShell เพื่อให้สลับไปมาได้ทุกหน้า
// เมื่อมีระบบล็อกอิน มุมมองจะมาจากบทบาทผู้ใช้ (GET /api/auth/me) และเอาตัวสลับนี้ออกได้
import { MenuItem, TextField } from "@mui/material";
import { usePathname, useRouter } from "next/navigation";
import p from "./portal.module.css";

const views = [
  { href: "/employee", label: "พนักงานใหม่" },
  { href: "/manager", label: "หัวหน้างาน" },
  { href: "/team", label: "ฝ่ายสนับสนุน" },
  { href: "/hr/dashboard", label: "HR", match: "/hr" },
];

export default function ViewSwitcher() {
  const path = usePathname();
  const router = useRouter();
  const current = views.find((v) => path.startsWith(v.match ?? v.href));
  // ไม่ใช้ Tooltip เพราะลอยทับหัวข้อหน้า ใส่คำว่า "มุมมอง" ในช่องแทน
  return (
    <TextField
      select
      size="small"
      value={current?.href ?? ""}
      onChange={(e) => router.push(e.target.value)}
      slotProps={{
        htmlInput: { "aria-label": "สลับมุมมองสำหรับการสาธิต" },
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
