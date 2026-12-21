"use client";
import Add from "@mui/icons-material/AddRounded";
import Edit from "@mui/icons-material/EditOutlined";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { useEffect, useState } from "react";
import { samples, type Template } from "@/mocks/hr";
import s from "./hr.module.css";

const key = "firstday.templates.demo.v1";
export default function Templates() {
  const [rows, setRows] = useState(samples);
  const [draft, setDraft] = useState<Template | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const data = JSON.parse(saved);
        if (
          !Array.isArray(data) ||
          !data.every(
            (t) =>
              typeof t?.id === "string" &&
              typeof t?.name === "string" &&
              Array.isArray(t.items) &&
              t.items.every((v: unknown) => typeof v === "string"),
          )
        )
          throw Error();
        setRows(data);
      }
    } catch {
      setError("อ่านข้อมูลในเครื่องไม่ได้ จึงแสดงแม่แบบตัวอย่าง");
    }
  }, []);
  function save() {
    if (!draft) return;
    const name = draft.name.trim();
    const items = draft.items.map((v) => v.trim()).filter(Boolean);
    if (!name || !items.length)
      return setError("กรุณาใส่ชื่อแม่แบบและอย่างน้อย 1 งาน");
    if (new Set(items).size !== items.length)
      return setError("มีชื่องานซ้ำในแม่แบบ");
    if (rows.some((t) => t.id !== draft.id && t.name === name))
      return setError("มีแม่แบบชื่อนี้แล้ว");
    const value = { name, items, id: draft.id || String(Date.now()) };
    const result = draft.id
      ? rows.map((t) => (t.id === draft.id ? value : t))
      : [...rows, value];
    try {
      localStorage.setItem(key, JSON.stringify(result));
    } catch {
      return setError("บันทึกไม่ได้ โปรดตรวจสอบสิทธิ์จัดเก็บข้อมูลของเบราว์เซอร์");
    }
    setRows(result);
    setDraft(null);
    setError("");
  }
  const close = () => {
    setDraft(null);
    setError("");
  };
  return (
    <>
      <div className={s.tools} style={{ padding: 0, marginBottom: 20 }}>
        <h1 className={s.heading}>แม่แบบงาน</h1>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => {
            setError("");
            setDraft({ id: "", name: "", items: [] });
          }}
        >
          สร้างแม่แบบ
        </Button>
      </div>
      <p>บันทึกแม่แบบทดลองในเบราว์เซอร์นี้เท่านั้น การแก้ไขจะไม่เปลี่ยนงานในแผนเดิม</p>
      {error && !draft && <Alert severity="warning">{error}</Alert>}
      <div className={s.templates}>
        {rows.map((row) => (
          <section className={s.panel} style={{ padding: 22 }} key={row.id}>
            <h2>{row.name}</h2>
            <ol>
              {row.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
            <Button
              startIcon={<Edit />}
              variant="outlined"
              onClick={() => {
                setError("");
                setDraft(row);
              }}
            >
              แก้ไขแม่แบบ
            </Button>
          </section>
        ))}
      </div>
      <Dialog open={!!draft} onClose={close} fullWidth maxWidth="sm">
        <DialogTitle>{draft?.id ? "แก้ไขแม่แบบ" : "สร้างแม่แบบ"}</DialogTitle>
        {draft && (
          <DialogContent>
            <TextField
              fullWidth
              margin="normal"
              label="ชื่อแม่แบบ"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <TextField
              fullWidth
              multiline
              minRows={5}
              margin="normal"
              label="รายการงาน (หนึ่งงานต่อบรรทัด)"
              value={draft.items.join("\n")}
              onChange={(e) =>
                setDraft({ ...draft, items: e.target.value.split("\n") })
              }
            />
            {error && <Alert severity="error">{error}</Alert>}
          </DialogContent>
        )}
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={close}>ยกเลิก</Button>
          <Button variant="contained" onClick={save}>
            บันทึก
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
