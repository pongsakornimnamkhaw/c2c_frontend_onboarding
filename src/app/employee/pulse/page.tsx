"use client";
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { Access, Card, Records, useAction } from "@/components/firstDay/Panel";
import { type Client, moments, type Pulse } from "@/services/firstDay";
export default function Page() {
  return (
    <Access view="employee">
      {(api) => (
        <Records load={api.history}>
          {(rows, reload) => <CheckIn api={api} rows={rows} reload={reload} />}
        </Records>
      )}
    </Access>
  );
}
function CheckIn({
  api,
  rows,
  reload,
}: {
  api: Client;
  rows: Pulse[];
  reload: () => void;
}) {
  const available = moments.filter(
    (m) => !rows.some((row) => row.moment === m),
  );
  const [moment, setMoment] = useState<Pulse["moment"] | undefined>(
    available[0],
  );
  const [mood, setMood] = useState(0);
  const [comment, setComment] = useState("");
  const [contact, setContact] = useState(false);
  const { busy, run, feedback } = useAction();
  return (
    <>
      <Card title="วันนี้รู้สึกอย่างไรบ้าง">
        <Alert severity="info">
          HR ที่ดูแลคุณจะเห็นคำตอบนี้ หัวหน้างานไม่มีสิทธิ์ดู คำตอบไม่มีผลต่อการผ่านทดลองงาน
          คุณข้ามรอบนี้ได้
        </Alert>
        {moment ? (
          <>
            <TextField
              select
              value={moment}
              label="รอบเช็กความรู้สึก"
              onChange={(e) => setMoment(e.target.value as Pulse["moment"])}
            >
              {available.map((m) => (
                <MenuItem key={m} value={m}>
                  วันที่ {m.slice(3)}
                </MenuItem>
              ))}
            </TextField>
            <Stack direction="row" spacing={0.5}>
              {["แย่มาก", "ไม่ค่อยดี", "เฉย ๆ", "ดี", "ดีมาก"].map((label, i) => (
                <Button
                  key={label}
                  aria-label={label}
                  aria-pressed={mood === i + 1}
                  variant={mood === i + 1 ? "contained" : "outlined"}
                  sx={{ minWidth: 0, flex: 1, fontSize: 24 }}
                  onClick={() => setMood(i + 1)}
                >
                  {["😞", "🙁", "😐", "🙂", "😄"][i]}
                </Button>
              ))}
            </Stack>
            <Typography>1 แย่มาก · 3 เฉย ๆ · 5 ดีมาก</Typography>
            <TextField
              multiline
              minRows={3}
              label="อยากเล่าอะไรเพิ่มเติมไหม"
              value={comment}
              slotProps={{ htmlInput: { maxLength: 1000 } }}
              onChange={(e) => setComment(e.target.value)}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={contact}
                  onChange={(e) => setContact(e.target.checked)}
                />
              }
              label="ต้องการให้ HR ติดต่อกลับ"
            />
            {feedback}
            <Button
              variant="contained"
              disabled={!mood || busy}
              onClick={() =>
                run(async () => {
                  await api.respond({
                    moment,
                    mood,
                    comment: comment.trim() || undefined,
                    wantsContact: contact,
                  });
                  reload();
                })
              }
            >
              ส่งความรู้สึก
            </Button>
          </>
        ) : (
          <Alert severity="success">ส่งครบทุกช่วงแล้ว</Alert>
        )}
      </Card>
      <Card title="คำตอบของฉัน">
        {rows.length
          ? rows.map((row) => (
              <Typography key={row.moment}>
                วันที่ {row.moment.slice(3)} · {row.mood}/5 {row.comment}{" "}
                {row.wantsContact && "· ขอให้ติดต่อกลับ"}
              </Typography>
            ))
          : "ยังไม่มีคำตอบ"}
      </Card>
    </>
  );
}
