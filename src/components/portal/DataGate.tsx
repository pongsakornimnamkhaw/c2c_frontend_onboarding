"use client";
// รอข้อมูลจาก Backend ก่อนแสดงหน้า และแจ้งเมื่อเชื่อมต่อไม่ได้
// โหมดข้อมูลจำลองพร้อมเสมอ จึงแสดงเนื้อหาทันที
import { Alert, Button, CircularProgress } from "@mui/material";
import type { View } from "@/services/api";
import { refresh, useRemote, useView } from "@/services/onboarding";
import p from "./portal.module.css";

export default function DataGate({
  view,
  children,
}: {
  view: View;
  children: React.ReactNode;
}) {
  useView(view);
  const { ready, error } = useRemote(view);
  const alert = error && (
    <Alert
      severity="error"
      sx={{ mb: 2 }}
      action={
        <Button color="inherit" size="small" onClick={refresh}>
          ลองใหม่
        </Button>
      }
    >
      {error}
    </Alert>
  );
  if (ready)
    return (
      <>
        {alert}
        {children}
      </>
    );
  return (
    alert || (
      <output className={p.loading}>
        <CircularProgress size={22} /> กำลังโหลดข้อมูล
      </output>
    )
  );
}
