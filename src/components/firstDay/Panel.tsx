"use client";
import {
  Alert,
  Button,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { apiMode, ssoMode } from "@/lib/dataSource";
import { devUser } from "@/services/api";
import { type Client, firstDay } from "@/services/firstDay";
import { useMe, usePeople, useViewer } from "@/services/onboarding";

export function Access({
  view: role,
  templateAdmin = false,
  children,
}: {
  view: "employee" | "team" | "hr";
  /** หน้า HR ที่ Backend ให้ผู้ดูแลแม่แบบใช้ได้ด้วย */
  templateAdmin?: boolean;
  children: (api: Client) => ReactNode;
}) {
  const viewer = useViewer();
  const { employees, supportStaff } = usePeople();
  const employee =
    employees.find((person) => person.id === viewer.employeeId) ?? employees[0];
  const staff =
    supportStaff.find((person) => person.id === viewer.supportId) ??
    supportStaff[0];
  const me = useMe();
  let as: string | undefined;
  if (!ssoMode) {
    if (role === "hr") as = devUser({ role });
    if (role === "employee" && employee)
      as = devUser({ role, employeeId: employee.id });
    if (role === "team" && staff)
      as = devUser({ role: "owner", team: staff.team });
  }
  const api = useMemo(() => firstDay(as), [as]);
  if (!apiMode)
    return <Alert severity="info">กรุณาเปิดโหมด API เพื่อใช้บริการนี้</Alert>;
  if (ssoMode && !me) return <LinearProgress />;
  if (
    (role === "hr" &&
      ssoMode &&
      !me?.hrScopes.length &&
      !(templateAdmin && me?.isTemplateAdmin)) ||
    (role === "team" && (ssoMode ? !me?.teams.length : !staff)) ||
    (role === "employee" && ssoMode && me?.newHireId == null)
  )
    return <Alert severity="error">ไม่มีสิทธิ์เข้าถึง</Alert>;
  return (
    <Stack
      key={[role, as, me?.email, employee?.id, staff?.id].join(":")}
      spacing={2}
      sx={{ maxWidth: 900, mx: "auto", overflowWrap: "anywhere" }}
    >
      {children(api)}
    </Stack>
  );
}

export function Card({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        {children}
      </Stack>
    </Paper>
  );
}

export function Records<T>({
  load,
  children,
}: {
  load: () => Promise<T[]>;
  children: (rows: T[], reload: () => void) => ReactNode;
}) {
  const [rows, setRows] = useState<T[]>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  function reload() {
    setRows(undefined);
    setError("");
    setVersion((v) => v + 1);
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: version triggers manual refresh
  useEffect(() => {
    let active = true;
    load().then(
      (data) => {
        if (active) setRows(data);
      },
      (e) => {
        if (active) setError(e.message);
      },
    );
    return () => {
      active = false;
    };
  }, [load, version]);
  if (error)
    return (
      <Alert severity="error" action={<Button onClick={reload}>ลองใหม่</Button>}>
        {error}
      </Alert>
    );
  if (!rows) return <LinearProgress />;
  return (
    <>
      {children(rows, reload)}
      <Button onClick={reload}>โหลดข้อมูลล่าสุด</Button>
    </>
  );
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  /** task คืนข้อความเองได้ ถ้าต้องใช้ผลจาก Backend ในข้อความสำเร็จ */
  async function run(task: () => Promise<unknown>, success = "") {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await task();
      setMessage(typeof result === "string" ? result : success);
    } catch (e) {
      setError(e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }
  const feedback = (
    <>
      {busy && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}
    </>
  );
  return { busy, run, feedback };
}
