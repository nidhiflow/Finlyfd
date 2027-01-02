import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router";
import { User, Mail, Lock, Eye, EyeOff, Phone } from "lucide-react";
import { googleSignInAvailable } from "../../services/features";
import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import { authAPI } from "../../services/api";
import { localAuthService } from "../../services/authLocal";
import { LegalLinks } from "../../components/LegalLinks";

export function SignupScreen() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showOTP, setShowOTP] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const [googleBtnWidth, setGoogleBtnWidth] = useState(320);

  useEffect(() => {
    const updateWidth = () => {
      if (googleBtnRef.current) {
        setGoogleBtnWidth(Math.min(400, googleBtnRef.current.offsetWidth));
      }
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    if (!credentialResponse.credential) {
      setError("Google sign-in failed. Please try again.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const response = await authAPI.googleLogin({ credential: credentialResponse.credential });
      if (response.token && response.user) {
        localAuthService.saveSessionEmail(response.user.email);
        localAuthService.updateLastActivity();
        navigate(response.user.isAdmin ? "/dashboard/admin" : "/quick-auth-setup");
      }
    } catch (err: any) {
      setError(err.message || "Google sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const isValidEmail = (emailVal: string) => EMAIL_RE.test(emailVal.trim());

  const isValidPhone = (phoneVal: string) => /^\d{10}$/.test(phoneVal.replace(/\D/g, ""));

  const handleSignup = async () => {
    setError("");

    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (phone.trim() && !isValidPhone(phone)) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    
    try {
      const response = await authAPI.signup({ email, password, name, phone });

      // OTP disabled on the backend → account created and signed in already.
      if (response.token && response.user) {
        localAuthService.saveSessionEmail(response.user.email);
        localAuthService.updateLastActivity();
        navigate(response.user.isAdmin ? "/dashboard/admin" : "/quick-auth-setup");
        return;
      }

      setShowOTP(true);
    } catch (err: any) {
      setError(err.message || "Signup failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleOTPVerify = async () => {
    const otpCode = otp.join("");
    
    if (otpCode.length !== 6) {
      setError("Please enter a valid 6-digit code");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const response=await authAPI.verifySignupOTP({ email, otp: otpCode });
      localAuthService.updateLastActivity();
      navigate(response.user.isAdmin ? "/dashboard/admin" : "/quick-auth-setup");
    } catch (err: any) {
      setError(err.message || "Invalid OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setError("");
    setLoading(true);

    try {
      await authAPI.signup({ email, password, name, phone });
      setError(""); // Clear any errors
      // Show success message (optional)
    } catch (err: any) {
      setError(err.message || "Failed to resend code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleOTPChange = (index: number, value: string) => {
    if (value.length <= 1 && /^\d*$/.test(value)) {
      const newOtp = [...otp];
      newOtp[index] = value;
      setOtp(newOtp);

      if (value && index < 5) {
        const nextInput = document.getElementById(`otp-${index + 1}`);
        nextInput?.focus();
      }
    }
  };

  return (
    <div className="flex flex-col min-h-screen px-6">
      <div className="pt-16 pb-8">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#D4A24C] to-[#D4A24C] flex items-center justify-center mb-6 shadow-lg shadow-[#D4A24C]/50">
          <span className="text-2xl font-bold text-ink">F</span>
        </div>
        <h1 className="text-3xl font-bold text-ink mb-2">Create account</h1>
        <p className="text-ink/50">Start managing your finances smarter</p>
      </div>

      {!showOTP ? (
        <>
          <div className="space-y-4 flex-1">
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
                <p className="text-red-500 text-sm">{error}</p>
              </div>
            )}

            <div>
              <label className="text-sm text-ink/70 mb-2 block">Full Name</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink/40" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full pl-12 pr-4 py-3.5 bg-[var(--surface)] border border-ink/10 rounded-xl text-ink placeholder:text-ink/30 focus:border-[#D4A24C] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-sm text-ink/70 mb-2 block">Email</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink/40" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={`w-full pl-12 pr-4 py-3.5 bg-[var(--surface)] border rounded-xl text-ink placeholder:text-ink/30 focus:outline-none transition-colors ${
                    email && !isValidEmail(email)
                      ? "border-red-500/50 focus:border-red-500"
                      : "border-ink/10 focus:border-[#D4A24C]"
                  }`}
                />
              </div>
              {email && !isValidEmail(email) && (
                <p className="text-red-400 text-xs mt-1.5 pl-1">
                  Enter a valid email address
                </p>
              )}
            </div>

            <div>
              <label className="text-sm text-ink/70 mb-2 block">Phone</label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink/40" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  className={`w-full pl-12 pr-4 py-3.5 bg-[var(--surface)] border rounded-xl text-ink placeholder:text-ink/30 focus:outline-none transition-colors ${
                    phone && !isValidPhone(phone)
                      ? "border-red-500/50 focus:border-red-500"
                      : "border-ink/10 focus:border-[#D4A24C]"
                  }`}
                />
              </div>
              {phone && !isValidPhone(phone) && (
                <p className="text-red-400 text-xs mt-1.5 pl-1">
                  Enter a valid 10-digit phone number
                </p>
              )}
            </div>

            <div>
              <label className="text-sm text-ink/70 mb-2 block">Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink/40" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a password"
                  className="w-full pl-12 pr-12 py-3.5 bg-[var(--surface)] border border-ink/10 rounded-xl text-ink placeholder:text-ink/30 focus:border-[#D4A24C] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5 text-ink/40" />
                  ) : (
                    <Eye className="w-5 h-5 text-ink/40" />
                  )}
                </button>
              </div>
            </div>

            <button
              onClick={handleSignup}
              disabled={loading}
              className="w-full py-4 bg-gradient-to-r from-[#D4A24C] to-[#D4A24C] rounded-xl text-ink font-semibold shadow-lg shadow-[#D4A24C]/30 hover:shadow-[#D4A24C]/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Creating Account..." : "Create Account"}
            </button>

            {googleSignInAvailable() && (
              <>
                <div className="relative py-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-ink/10"></div>
                  </div>
                  <div className="relative flex justify-center">
                    <span className="px-4 bg-[var(--bg-deep)] text-sm text-ink/50">or</span>
                  </div>
                </div>

                <div ref={googleBtnRef} className="w-full flex justify-center">
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() => setError("Google sign-in failed. Please try again.")}
                    theme="filled_black"
                    shape="pill"
                    size="large"
                    text="continue_with"
                    width={googleBtnWidth}
                  />
                </div>
              </>
            )}

            <p className="text-xs text-ink/40 text-center px-4">
              By signing up, you agree to our{" "}
              <Link to="/terms" className="underline hover:text-ink/70">Terms of Service</Link>
              {" "}and{" "}
              <Link to="/privacy" className="underline hover:text-ink/70">Privacy Policy</Link>
            </p>
          </div>

          <div className="py-6 text-center">
            <span className="text-ink/50">Already have an account? </span>
            <button
              onClick={() => navigate("/login")}
              className="text-[#D4A24C] font-semibold hover:text-[#D4A24C]"
            >
              Sign In
            </button>
          </div>
          <LegalLinks className="pb-6" />
        </>
      ) : (
        <>
          <div className="flex-1">
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-4">
                <p className="text-red-500 text-sm">{error}</p>
              </div>
            )}
            
            <div className="bg-[var(--surface)] border border-ink/10 rounded-2xl p-6 mb-6">
              <h2 className="text-xl font-semibold text-ink mb-2">Verify Your Email</h2>
              <p className="text-sm text-ink/50 mb-2">
                Enter the 6-digit code sent to {email}
              </p>
              <p className="text-xs text-blue-400/70 mb-6">
                Use the code from your verification email.
              </p>

              <div className="flex gap-2 justify-center mb-6">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    id={`otp-${index}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOTPChange(index, e.target.value)}
                    className="w-12 h-14 bg-[var(--bg-deep)] border border-ink/10 rounded-xl text-ink text-center text-xl font-semibold focus:border-[#D4A24C] focus:outline-none"
                  />
                ))}
              </div>

              <button
                onClick={handleResendOTP}
                disabled={loading}
                className="w-full text-sm text-[#D4A24C] hover:text-[#D4A24C] mb-4 disabled:opacity-50"
              >
                {loading ? "Sending..." : "Resend Code"}
              </button>

              <button
                onClick={handleOTPVerify}
                disabled={loading}
                className="w-full py-4 bg-gradient-to-r from-[#D4A24C] to-[#D4A24C] rounded-xl text-ink font-semibold shadow-lg shadow-[#D4A24C]/30 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Verifying..." : "Verify & Get Started"}
              </button>
            </div>

            <button
              onClick={() => setShowOTP(false)}
              className="w-full py-4 bg-[var(--surface)] border border-ink/10 rounded-xl text-ink font-semibold"
            >
              Back
            </button>
          </div>
        </>
      )}
    </div>
  );
}
