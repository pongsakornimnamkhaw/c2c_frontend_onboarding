"use client";
import {
  Alert,
  Button,
  Chip,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useRef, useState } from "react";
import { Access, Card, Records, useAction } from "@/components/firstDay/Panel";
import type { Answer, Client } from "@/services/firstDay";

export default function Page() {
  return <Access view="employee">{(api) => <Help api={api} />}</Access>;
}

function Help({ api }: { api: Client }) {
  const [question, setQuestion] = useState("");
  const [chat, setChat] = useState<{ question: string; reply: Answer }[]>([]);
  const [team, setTeam] = useState("");
  const [topic, setTopic] = useState("");
  const [detail, setDetail] = useState("");
  const [revision, setRevision] = useState(0);
  const form = useRef<HTMLDivElement>(null);
  const ask = useAction();
  const send = useAction();
  return (
    <>
      <Card title="ถามผู้ช่วย FirstDay">
        {!chat.length && (
          <Typography>
            มีข้อสงสัยเรื่องงานวันแรก เอกสาร หรือสวัสดิการ พิมพ์ถามได้เลย
          </Typography>
        )}
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          {["วันแรกต้องไปที่ไหน", "วันนี้มีงานอะไรบ้าง", "สวัสดิการมีอะไรบ้าง"].map(
            (prompt) => (
              <Chip
                key={prompt}
                variant="outlined"
                clickable
                disabled={ask.busy}
                label={prompt}
                onClick={() => setQuestion(prompt)}
              />
            ),
          )}
        </Stack>
        <Stack spacing={2} aria-live="polite">
          {chat.map(({ question, reply }, index) => (
            <Stack
              key={question + String(index)}
              spacing={1}
              alignItems="flex-start"
            >
              <Typography
                sx={{
                  alignSelf: "flex-end",
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  p: 1.5,
                  borderRadius: 2,
                }}
              >
                {question}
              </Typography>
              <Typography whiteSpace="pre-wrap">{reply.text}</Typography>
              {reply.isSampleData && <Chip label="ข้อมูลจำลอง" />}
              {reply.kind === "answer" && reply.source !== "none" && (
                <Typography variant="caption">
                  แหล่งข้อมูล · {reply.source}
                </Typography>
              )}
              {reply.suggestedTeamId != null && (
                <Button
                  disabled={send.busy}
                  onClick={() => {
                    setTopic(
                      question.slice(0, 200).replace(/[\uD800-\uDBFF]$/, ""),
                    );
                    setTeam(String(reply.suggestedTeamId ?? ""));
                    form.current?.scrollIntoView({ block: "center" });
                  }}
                >
                  ส่งต่อให้ฝ่ายดูแล
                </Button>
              )}
            </Stack>
          ))}
        </Stack>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const value = question.trim();
            ask.run(async () => {
              const reply = await api.ask(value);
              if (!reply?.text) throw new Error("ไม่ได้รับคำตอบจากระบบ");
              setChat((previous) => [...previous, { question: value, reply }]);
              setQuestion("");
            });
          }}
        >
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <TextField
              fullWidth
              label="คำถามของคุณ"
              value={question}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              disabled={ask.busy}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <Button
              variant="contained"
              type="submit"
              disabled={ask.busy || !question.trim()}
            >
              ถาม
            </Button>
          </Stack>
        </form>
        {ask.feedback}
      </Card>
      <div ref={form}>
        <Card title="ส่งเรื่องขอความช่วยเหลือ">
          <Alert severity="info">
            {team
              ? "ผู้ช่วยเลือกฝ่ายจากหัวข้อแล้ว ชื่อฝ่ายจะแสดงหลังส่งเรื่อง หากต้องการฝ่ายอื่น ให้ใส่ชื่อฝ่ายในหัวข้อ"
              : "ผู้ช่วยจะเลือกฝ่ายจากหัวข้อ หากรู้ว่าต้องการฝ่ายไหน ใส่ชื่อฝ่ายในหัวข้อได้"}
          </Alert>
          <TextField
            label="หัวข้อ"
            disabled={send.busy}
            value={topic}
            slotProps={{ htmlInput: { maxLength: 200 } }}
            onChange={(e) => {
              setTopic(e.target.value);
              setTeam("");
            }}
          />
          <TextField
            multiline
            minRows={3}
            label="รายละเอียด"
            disabled={send.busy}
            value={detail}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
            onChange={(e) => setDetail(e.target.value)}
          />
          {send.feedback}
          <Button
            variant="contained"
            disabled={send.busy || !topic.trim() || !detail.trim()}
            onClick={() =>
              send.run(async () => {
                if (!team) {
                  const suggestion = await api.ask(topic.trim());
                  if (!suggestion.suggestedTeamId)
                    throw new Error("ยังหาฝ่ายที่รับเรื่องไม่ได้ กรุณาระบุชื่อฝ่ายในหัวข้อ");
                  setTeam(String(suggestion.suggestedTeamId));
                  return;
                }
                const sent = await api.submit({
                  teamId: Number(team),
                  topic: topic.trim(),
                  detail: detail.trim(),
                });
                setTopic("");
                setTeam("");
                setDetail("");
                setRevision((v) => v + 1);
                return `ส่งเรื่องให้${sent?.teamName ?? "ฝ่ายที่ดูแล"}แล้ว`;
              })
            }
          >
            {team ? "ยืนยันส่งเรื่อง" : "ตรวจสอบฝ่ายที่รับเรื่อง"}
          </Button>
        </Card>
      </div>
      <Card title="เรื่องของฉัน">
        <Records key={revision} load={api.mine}>
          {(rows) =>
            rows.length
              ? rows.map((row) => (
                  <Alert
                    key={row.id}
                    severity={row.status === "resolved" ? "success" : "info"}
                  >
                    <strong>{row.topic}</strong> · {row.teamName ?? row.teamId}{" "}
                    ·{" "}
                    {
                      {
                        open: "รอรับเรื่อง",
                        in_progress: "กำลังดำเนินการ",
                        resolved: "แก้ไขแล้ว",
                      }[row.status]
                    }
                    <Typography>{row.detail}</Typography>
                    {row.resolutionNote}
                  </Alert>
                ))
              : "ยังไม่มีเรื่องที่ส่ง"
          }
        </Records>
      </Card>
    </>
  );
}
