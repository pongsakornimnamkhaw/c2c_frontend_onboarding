"use client";
import Assignment from "@mui/icons-material/AssignmentTurnedInOutlined";
import Calendar from "@mui/icons-material/CalendarTodayOutlined";
import Arrow from "@mui/icons-material/ChevronRightRounded";
import Close from "@mui/icons-material/CloseRounded";
import Groups from "@mui/icons-material/GroupsOutlined";
import Help from "@mui/icons-material/HelpOutlineRounded";
import Logout from "@mui/icons-material/LogoutRounded";
import Menu from "@mui/icons-material/MenuRounded";
import Bell from "@mui/icons-material/NotificationsNoneRounded";
import Dashboard from "@mui/icons-material/SpaceDashboardOutlined";
import Template from "@mui/icons-material/ViewQuiltOutlined";
import {
  Badge,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  IconButton,
} from "@mui/material";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import DataGate from "@/components/portal/DataGate";
import ViewSwitcher from "@/components/portal/ViewSwitcher";
import { apiMode, ssoMode } from "@/lib/dataSource";
import { dateLabel, isTaskOverdue } from "@/mocks/hr";
import { onlyTemplateAdmin, userName } from "@/services/api";
import { useHires } from "@/services/hr";
import { useLogout, useMe, useRemote } from "@/services/onboarding";
import s from "./hr.module.css";

const links = [
  { path: "dashboard", name: "ภาพรวม", icon: Dashboard },
  { path: "employees", name: "พนักงานใหม่", icon: Groups },
  { path: "tasks", name: "ติดตามงาน", icon: Assignment },
  ...(apiMode
    ? [
        { path: "faqs", name: "จัดการคำถามที่พบบ่อย", icon: Help },
        { path: "pulse", name: "ความรู้สึกพนักงาน", icon: Groups },
      ]
    : []),
  { path: "templates", name: "แม่แบบงาน", icon: Template },
];
/** หน้าที่ผู้ดูแลแม่แบบซึ่งไม่ได้เป็น HR เปิดได้ ตัวแรกคือหน้าแรก */
const templateAdminLinks = links.filter(
  ({ path }) => path === "faqs" || path === "templates",
);
export function Portrait({ index }: { index: number }) {
  return (
    <span
      className={s.portrait}
      aria-hidden="true"
      style={{
        backgroundPosition: `${(index % 3) * 50}% ${Math.floor(index / 3) * 50}%`,
      }}
    />
  );
}
export default function HrShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const { ready } = useRemote("hr");
  const me = useMe();
  const logout = useLogout();
  const late = useHires()
    .flatMap((h) => h.tasks)
    .filter(isTaskOverdue).length;
  const limited = onlyTemplateAdmin(me);
  const shown = limited ? templateAdminLinks : links;
  const current = shown.find((item) => path.startsWith(`/hr/${item.path}`));
  const router = useRouter();
  const blocked = limited && !current;
  useEffect(() => {
    if (blocked) router.replace(`/hr/${templateAdminLinks[0].path}`);
  }, [blocked, router]);
  const nav = (
    <div className={s.side}>
      <div className={s.brand}>
        <Image
          src="/firstday/supalai.svg"
          alt="Supalai"
          width={107}
          height={25}
          priority
        />
        <span>FirstDay</span>
        <IconButton
          aria-label="ปิดเมนู"
          sx={{ display: { md: "none" }, ml: "auto" }}
          onClick={() => setMenu(false)}
        >
          <Close />
        </IconButton>
      </div>
      <nav className={s.nav} aria-label="เมนูฝ่ายบุคคล">
        <small>{limited ? "ผู้ดูแลแม่แบบ" : "พื้นที่ทำงาน HR"}</small>
        {shown.map(({ path: key, name, icon: Icon }) => (
          <Link
            href={`/hr/${key}`}
            key={key}
            aria-current={key === current?.path ? "page" : undefined}
            onClick={() => setMenu(false)}
          >
            <Icon fontSize="small" />
            {name}
          </Link>
        ))}
      </nav>
      {!limited && (
        <button
          className={s.help}
          type="button"
          onClick={() => {
            setMenu(false);
            setHelp(true);
          }}
        >
          <Help fontSize="small" />
          วิธีใช้งาน
        </button>
      )}
      {ssoMode && (
        <button className={s.help} type="button" onClick={logout}>
          <Logout fontSize="small" />
          ออกจากระบบ
        </button>
      )}
    </div>
  );
  return (
    <div className={s.shell}>
      <aside className={s.desktop}>{nav}</aside>
      <Drawer open={menu} onClose={() => setMenu(false)}>
        {nav}
      </Drawer>
      <div className={s.work}>
        <header className={s.top}>
          <IconButton
            aria-label="เปิดเมนู"
            onClick={() => setMenu(true)}
            sx={{ display: { md: "none" } }}
          >
            <Menu />
          </IconButton>
          <span className={s.crumb}>
            Onboarding <Arrow fontSize="small" />
          </span>
          <b>{current?.name}</b>
          <span className={s.demo}>
            {apiMode ? "เชื่อม Backend" : "ข้อมูลจำลอง"}
          </span>
          <span className={s.date}>
            <Calendar sx={{ fontSize: 16 }} />
            {ready && dateLabel}
          </span>
          <ViewSwitcher />
          {!limited && (
            <IconButton
              aria-label={`เปิดงานที่ต้องติดตาม ${late} งานเกินกำหนด`}
              component={Link}
              href="/hr/tasks"
            >
              <Badge color="error" variant="dot" invisible={!late}>
                <Bell />
              </Badge>
            </IconButton>
          )}
          <div className={s.profile}>
            <Portrait index={1} />
            <span>{ssoMode ? me && userName(me) : "มิน · HR"}</span>
          </div>
        </header>
        <main className={s.main}>
          <DataGate view="hr">{!blocked && children}</DataGate>
        </main>
      </div>
      <Dialog open={help} onClose={() => setHelp(false)}>
        <DialogTitle>วิธีใช้งาน FirstDay</DialogTitle>
        <DialogContent>
          <p>
            เลือกตัวเลขในหน้าภาพรวมเพื่อกรองรายชื่อ
            แล้วเลือกพนักงานเพื่อดูงานที่ยังค้างและฝ่ายที่รับผิดชอบ
          </p>
          <br />
          <p>
            หน้า “ติดตามงาน” แสดงงานที่ยังไม่เสร็จ เรียงวันครบกำหนดจากเก่าไปใหม่
            {!apiMode && `ข้อมูลสาธิตอ้างอิงวันที่ ${dateLabel}`}
          </p>
          <br />
          <p>
            {apiMode
              ? "หน้า “แม่แบบงาน” แสดงแม่แบบที่ระบบใช้สร้างแผนให้พนักงานใหม่อัตโนมัติ"
              : "หน้า “แม่แบบงาน” บันทึกเฉพาะในเบราว์เซอร์นี้ การแก้แม่แบบจะไม่เปลี่ยนงานของพนักงานเดิม กรุณาใช้ข้อมูลสมมติ"}
          </p>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHelp(false)}>เข้าใจแล้ว</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
