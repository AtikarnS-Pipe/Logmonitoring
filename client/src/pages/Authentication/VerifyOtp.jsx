import { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { Shield, Key } from "lucide-react";

function VerifyOtp() {
  const navigate = useNavigate();
  const location = useLocation();
  const { username } = location.state || {};
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // ถ้าไม่มี username แสดงว่ามาจากหน้าอื่น — ส่งกลับ Forgot
    if (!username) {
      navigate("/forgot-password");
    }
  }, [username, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await axios.post("/backapi/auth/verify-otp", {
        username,
        input_otp: otp,
      });
      const { resetToken } = res.data;
      localStorage.setItem("resetToken", resetToken);
      navigate("/reset-password", { state: { username } });
    } catch (err) {
      setError("OTP ไม่ถูกต้อง หรือหมดอายุ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white shadow-lg rounded-xl p-8 w-full max-w-md">
        <div className="flex justify-center mb-4">
          <div className="bg-blue-100 p-3 rounded-full">
            <Shield className="text-blue-500 w-8 h-8" />
          </div>
        </div>

        <h2 className="text-2xl font-semibold text-center mb-1">
          Verify OTP
        </h2>
        <p className="text-sm text-gray-500 text-center mb-2">
          Enter your email to receive an OTP
        </p>
        <p className="text-sm text-gray-500 text-center mb-6">
          We've sent a 6‑digit code to{" "}
          <span className="font-semibold">{username}</span>
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Key className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
              maxLength={6}
            />
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-500 hover:bg-blue-600 text-white py-2 rounded-lg flex items-center justify-center space-x-2 transition"
          >
            <Shield className="w-5 h-5" />
            <span>{loading ? "Verifying..." : "Verify OTP"}</span>
          </button>
        </form>

        <div className="mt-4 text-center">
          <a href="/" className="text-sm text-blue-500 hover:underline">
            ← Back to Login
          </a>
        </div>
      </div>
    </div>
  );
}

export default VerifyOtp;
