import { Box, Button, Typography } from "@mui/material";

export default function Home() {
  return (
    <Box sx={{ p: 5 }}>
      <Typography variant="h4">FirstDay | Supalai</Typography>

      <Typography sx={{ my: 2 }}>ระบบ Onboarding พนักงานใหม่</Typography>

      <Button variant="contained">เข้าสู่ระบบ</Button>
    </Box>
  );
}
