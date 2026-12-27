// เลือกแหล่งข้อมูลของเว็บด้วย NEXT_PUBLIC_DATA_SOURCE ใน .env.local
// - ไม่ตั้งค่า = ข้อมูลจำลองในเบราว์เซอร์ (อ้างอิงวันที่ 21 ธ.ค. 2569 เสมอ)
// - api        = Backend จริง (ผ่าน rewrites ใน next.config.ts) และใช้วันที่ปัจจุบัน
export const apiMode = process.env.NEXT_PUBLIC_DATA_SOURCE === "api";
/**
 * NEXT_PUBLIC_AUTH=sso = พนักงานเข้าผ่าน Authentik เห็นเฉพาะมุมมองของตัวเอง และไม่ส่ง X-Dev-User
 * ไม่ตั้งค่า = สลับมุมมองได้อิสระสำหรับสาธิต
 */
export const ssoMode = apiMode && process.env.NEXT_PUBLIC_AUTH === "sso";

/** วันที่ปัจจุบันตามเวลาไทย รูปแบบ YYYY-MM-DD */
function bangkokToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
  }).format(new Date());
}
// ฝั่ง server ยังไม่แสดงข้อมูลจาก API (รอ DataGate) จึงไม่อ่านเวลาปัจจุบันตอน prerender
export const today =
  apiMode && typeof window !== "undefined" ? bangkokToday() : "2026-12-21";
