"use client";
import {
  Alert,
  Checkbox,
  FormControlLabel,
  LinearProgress,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { Access, Card, Records } from "@/components/firstDay/Panel";
import { moments, type Pulse } from "@/services/firstDay";

export default function Page() {
  return (
    <Access view="hr">
      {(api) => (
        <Records load={api.dashboard}>
          {(rows) => <Dashboard rows={rows} />}
        </Records>
      )}
    </Access>
  );
}
function Dashboard({ rows }: { rows: Pulse[] }) {
  const [moment, setMoment] = useState("all");
  const [contact, setContact] = useState(false);
  const filtered = rows.filter(
    (row) =>
      (moment === "all" || row.moment === moment) &&
      (!contact || row.wantsContact),
  );
  const requests = filtered.filter((row) => row.wantsContact).length;
  return (
    <>
      <Card title="ความรู้สึกพนักงานในขอบเขตของฉัน">
        <TextField
          select
          label="รอบ"
          value={moment}
          onChange={(e) => setMoment(e.target.value)}
        >
          <MenuItem value="all">ทุกรอบ</MenuItem>
          {moments.map((m) => (
            <MenuItem key={m} value={m}>
              วันที่ {m.slice(3)}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          label="เฉพาะผู้ที่ขอให้ติดต่อกลับ"
          control={
            <Checkbox
              checked={contact}
              onChange={(e) => setContact(e.target.checked)}
            />
          }
        />
        {filtered.length ? (
          <>
            <Typography variant="h5">
              {filtered.length} คำตอบ · ขอให้ติดต่อกลับ {requests} รายการ
            </Typography>
            {moments.map((m) => {
              const group = filtered.filter((row) => row.moment === m);
              if (!group.length) return null;
              const avg =
                group.reduce((sum, row) => sum + row.mood, 0) / group.length;
              return (
                <div key={m}>
                  <Typography>
                    วันที่ {m.slice(3)} · เฉลี่ย {avg.toFixed(1)}/5 จาก{" "}
                    {group.length} คำตอบ
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    value={avg * 20}
                    sx={{ height: 10, borderRadius: 2, mt: 1 }}
                  />
                </div>
              );
            })}
          </>
        ) : (
          <Alert severity="info">ไม่มีคำตอบในช่วงที่เลือก</Alert>
        )}
      </Card>
      {filtered.map((row, i) => (
        <Alert
          key={[row.newHireId, row.moment, i].join("-")}
          severity={row.wantsContact ? "warning" : "info"}
        >
          <strong>
            {row.newHireName ?? row.newHireId} · วันที่ {row.moment.slice(3)} ·{" "}
            {row.mood}/5 {row.department && ` · ${row.department}`}
          </strong>
          {row.wantsContact && " · ขอให้ติดต่อกลับ"}
          <Typography whiteSpace="pre-wrap">{row.comment}</Typography>
        </Alert>
      ))}
    </>
  );
}
