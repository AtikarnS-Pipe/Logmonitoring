import { Routes, Route } from "react-router-dom";
import App from "./App"; // ไฟล์ที่คุณให้มา

export default function AppRoutes() {
  return (
    <Routes>
      {/* route หลัก → ยังคงใช้ switch–case ของ App */}
      <Route path="/*" element={<App />} />
      
      {/* route อื่น ๆ ที่อยากเพิ่ม */}
      <Route path="/login" element={<Login />} />
      <Route path="/about" element={<About />} />
    </Routes>
  );
}
