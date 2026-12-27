import type { NextConfig } from "next";

// ที่อยู่ของ c2c_backend_onboarding ใช้เมื่อ NEXT_PUBLIC_DATA_SOURCE=api
const backend = process.env.BACKEND_URL ?? "http://localhost:5253";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // เรียก API ผ่านโดเมนเดียวกับเว็บ cookie ของพนักงานใหม่จึงใช้ได้โดยไม่ต้องเปิด CORS
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
