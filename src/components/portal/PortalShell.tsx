"use client";
// โครงหน้าสำหรับพนักงานใหม่ หัวหน้างาน และฝ่ายสนับสนุน
// ใช้คลาสจาก hr.module.css (ของคนที่ 1) เพื่อให้หน้าตาตรงกับฝั่ง HR โดยไม่แก้ไฟล์นั้น
import Assignment from "@mui/icons-material/AssignmentTurnedInOutlined";
import Calendar from "@mui/icons-material/CalendarTodayOutlined";
import Gift from "@mui/icons-material/CardGiftcardOutlined";
import Arrow from "@mui/icons-material/ChevronRightRounded";
import Close from "@mui/icons-material/CloseRounded";
import Docs from "@mui/icons-material/DescriptionOutlined";
import Groups from "@mui/icons-material/GroupsOutlined";
import Logout from "@mui/icons-material/LogoutRounded";
import Menu from "@mui/icons-material/MenuRounded";
import Refresh from "@mui/icons-material/RefreshRounded";
import Restart from "@mui/icons-material/RestartAltRounded";
import Route from "@mui/icons-material/RouteOutlined";
import { Drawer, IconButton, MenuItem, TextField } from "@mui/material";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { Portrait } from "@/components/hr/HrShell";
import s from "@/components/hr/hr.module.css";
import { apiMode, ssoMode } from "@/lib/dataSource";
import { dateLabel } from "@/mocks/hr";
import { owners } from "@/mocks/onboarding";
import {
  refresh,
  resetDemo,
  setViewer,
  useLogout,
  useOnboarding,
  usePeople,
  useRemote,
  useViewer,
} from "@/services/onboarding";
import DataGate from "./DataGate";
import p from "./portal.module.css";
import ViewSwitcher from "./ViewSwitcher";

export type Role = "employee" | "manager" | "team";
const roles = {
  employee: {
    title: "พื้นที่พนักงานใหม่",
    links: [
      { href: "/employee", name: "เส้นทางเริ่มงาน", icon: Route },
      ...(apiMode
        ? [
            {
              href: "/employee/help",
              name: "ถามผู้ช่วยและส่งเรื่อง",
              icon: Assignment,
            },
            { href: "/employee/pulse", name: "เช็กความรู้สึก", icon: Groups },
          ]
        : []),
      { href: "/employee/documents", name: "เอกสารของฉัน", icon: Docs },
      { href: "/employee/benefits", name: "สวัสดิการและทดลองงาน", icon: Gift },
    ],
  },
  manager: {
    title: "พื้นที่หัวหน้างาน",
    links: [{ href: "/manager", name: "ทีมของฉัน", icon: Groups }],
  },
  team: {
    title: "พื้นที่ฝ่ายสนับสนุน",
    links: [
      ...(apiMode
        ? [{ href: "/team/requests", name: "เรื่องขอความช่วยเหลือ", icon: Docs }]
        : []),
      { href: "/team", name: "งานที่ได้รับมอบหมาย", icon: Assignment },
    ],
  },
};

/** เลือกว่ากำลังสาธิตในฐานะใคร */
function Profile({ view }: { view: Role }) {
  const viewer = useViewer();
  const { employees, managers, supportStaff } = usePeople();
  const { signedIn } = useOnboarding();
  const options = {
    employee: {
      value: viewer.employeeId,
      people: employees.map((x) => ({ ...x, label: x.name })),
      set: (id: string) => setViewer({ employeeId: id }),
    },
    manager: {
      value: viewer.managerId,
      people: managers.map((x) => ({ ...x, label: x.name })),
      set: (id: string) => setViewer({ managerId: id }),
    },
    team: {
      value: viewer.supportId,
      people: supportStaff.map((x) => ({
        ...x,
        label: `${x.name.split(" ")[0]} · ${owners[x.team]}`,
      })),
      set: (id: string) => setViewer({ supportId: id }),
    },
  }[view];
  const { people } = options;
  const me = people.find((x) => x.id === options.value) ?? people[0];
  if (!me) return null;
  // เข้าระบบแล้วเห็นเฉพาะตัวเอง ยกเว้นคนที่อยู่หลายทีมยังเลือกทีมได้
  if (signedIn && people.length < 2)
    return (
      <div className={s.profile}>
        <Portrait index={me.photo} />
        <span>{me.name}</span>
      </div>
    );
  return (
    <div className={s.profile}>
      <Portrait index={me.photo} />
      <TextField
        select
        variant="standard"
        value={me.id}
        onChange={(e) => options.set(e.target.value)}
        slotProps={{
          input: { disableUnderline: true },
          htmlInput: { "aria-label": signedIn ? "เลือกทีม" : "สาธิตในฐานะ" },
        }}
        className={p.who}
      >
        {people.map((x) => (
          <MenuItem key={x.id} value={x.id}>
            {x.label}
          </MenuItem>
        ))}
      </TextField>
    </div>
  );
}

export default function PortalShell({
  view,
  children,
}: {
  view: Role;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  // Activity ของ Next 16 ซ่อนหน้าแทนการ unmount จึงปิดเมนูเองเมื่อหน้าถูกซ่อน
  useLayoutEffect(() => () => setMenu(false), []);
  const { ready } = useRemote(view);
  const signedIn = useOnboarding().signedIn === true || ssoMode;
  const logout = useLogout();
  const { title, links } = roles[view];
  const current = links.find((l) => path === l.href || path === `${l.href}/`);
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
      <nav className={s.nav} aria-label={title}>
        <small>{title}</small>
        {links.map(({ href, name, icon: Icon }) => (
          <Link
            href={href}
            key={href}
            aria-current={href === current?.href ? "page" : undefined}
            onClick={() => setMenu(false)}
          >
            <Icon fontSize="small" />
            {name}
          </Link>
        ))}
      </nav>
      {apiMode ? (
        <button
          className={s.help}
          type="button"
          onClick={signedIn ? logout : refresh}
        >
          {signedIn ? (
            <Logout fontSize="small" />
          ) : (
            <Refresh fontSize="small" />
          )}
          {signedIn ? "ออกจากระบบ" : "โหลดข้อมูลล่าสุด"}
        </button>
      ) : (
        <button
          className={s.help}
          type="button"
          onClick={() => {
            if (window.confirm("ล้างสถานะที่ทดลองกดไว้ และกลับไปใช้ข้อมูลตั้งต้น?"))
              resetDemo();
          }}
        >
          <Restart fontSize="small" />
          รีเซ็ตข้อมูลสาธิต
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
          <b className={p.current}>{current?.name}</b>
          <span className={s.demo}>
            {apiMode ? "เชื่อม Backend" : "ข้อมูลจำลอง"}
          </span>
          <span className={s.date}>
            <Calendar sx={{ fontSize: 16 }} />
            {ready && dateLabel}
          </span>
          {(ssoMode || !signedIn) && <ViewSwitcher />}
          {ready && <Profile view={view} />}
        </header>
        <main className={s.main}>
          <DataGate view={view}>{children}</DataGate>
        </main>
      </div>
    </div>
  );
}
