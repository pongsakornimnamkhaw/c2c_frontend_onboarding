"use client";
import { Button, Container, Paper, Stack, Typography } from "@mui/material";
import Link from "next/link";

export default function HelpPage() {
  return (
    <Container maxWidth="sm" component="main" sx={{ py: { xs: 4, md: 10 } }}>
      <Paper variant="outlined" sx={{ p: { xs: 3, md: 5 }, borderRadius: 3 }}>
        <Stack spacing={3}>
          <Typography component="h1" variant="h4">
            ช่วยเหลือการเข้าใช้งาน
          </Typography>
          <section>
            <Typography variant="h6" component="h2">
              ยังไม่ได้รับอีเมลเริ่มงาน
            </Typography>
            <Typography>
              ตรวจโฟลเดอร์จดหมายขยะ หากยังไม่พบ ให้ติดต่อ HR
              ที่ประสานงานวันเริ่มงานเพื่อยืนยันอีเมลที่ลงทะเบียน
            </Typography>
          </section>
          <section>
            <Typography variant="h6" component="h2">
              ลิงก์หมดอายุหรือเปิดไม่ได้
            </Typography>
            <Typography>
              กลับหน้าเข้าสู่ระบบเพื่อขอลิงก์ใหม่ แล้วเปิดลิงก์จากอีเมลฉบับล่าสุด เก็บลิงก์ไว้ใช้ส่วนตัว
            </Typography>
          </section>
          <section>
            <Typography variant="h6" component="h2">
              เข้าด้วยบัญชีบริษัทแล้วไม่พบงาน
            </Typography>
            <Typography>
              ตรวจว่าคุณใช้บัญชีบริษัทที่ได้รับมอบหมาย หากยังไม่พบงาน แจ้ง HR
              พร้อมชื่อฝ่ายและข้อความผิดพลาด โดยเก็บรหัสผ่านและรหัสยืนยันไว้เป็นความลับ
            </Typography>
          </section>
          <Button component={Link} href="/" variant="contained">
            กลับหน้าเข้าสู่ระบบ
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
}
