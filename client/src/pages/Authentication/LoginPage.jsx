import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { User, Lock, Mail, Eye, EyeOff, Loader2 } from "lucide-react";

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [disabled, setDisabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await axios.post("/backapi/auth/login", { username, password });
      const token = res.data.data.token;
      localStorage.setItem("token", token);
      console.log("Login successful, token stored.", res.data.data);

      // ✅ แสดงหน้าโหลด 0.5 วินาที
      setLoading(true);
      document.body.style.overflow = "hidden"; // ปิด scroll
      setTimeout(() => {
        navigate("/dashboard");
      }, 300);
    } catch (err) {
      setError("Login failed. Please check username or password.");
      setDisabled(true);
      setTimeout(() => setDisabled(false), 1000);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gray-50">
      {/* overlay loading */}
      {loading && (
        <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center animate-fadeOut">
          <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
          <p className="text-gray-600 font-medium">Redirecting...</p>
        </div>
      )}

      <div
        className={`bg-white shadow-lg rounded-xl p-8 w-full max-w-md transition-all duration-500 ${
          loading ? "opacity-0 scale-95" : "opacity-100 scale-100"
        }`}
      >
        {/* Icon Lock */}
        <div className="flex justify-center mb-4">
          <div className="bg-blue-100 p-3 rounded-full">
            <Lock className="text-blue-500 w-8 h-8" />
          </div>
        </div>

        <h2 className="text-2xl font-semibold text-center mb-1">Sign In</h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          Enter your credentials to access the dashboard
        </p>

        <form onSubmit={handleLogin} className="space-y-4">
          {/* Username */}
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Enter your username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={disabled || loading}
              className="w-full pl-12 pr-3 py-2 border border-gray-300 rounded-lg 
                         focus:ring-2 focus:ring-blue-400 focus:outline-none"
            />
          </div>

          {/* Password */}
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={disabled || loading}
              className="w-full pl-12 pr-10 py-2 border border-gray-300 rounded-lg 
                         focus:ring-2 focus:ring-blue-400 focus:outline-none appearance-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 focus:outline-none"
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </button>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={disabled || loading}
            className={`w-full py-2 rounded-lg flex items-center justify-center space-x-2 transition 
                       ${disabled || loading ? "bg-gray-400 cursor-not-allowed" : "bg-blue-500 hover:bg-blue-600 text-white"}`}
          >
            {/* <Lock className="w-5 h-5" /> */}
            <span>Sign in</span>
          </button>
        </form>

        <div className="mt-4 text-center">
          <a href="/forgot-password" className="text-sm text-blue-500 hover:underline">
            Forgot your password?
          </a>
        </div>
      </div>
    </div>
  );
}

export default Login;
