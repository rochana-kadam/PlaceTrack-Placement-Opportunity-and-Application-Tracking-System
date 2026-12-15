import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { FIGMA_ASSETS } from "../../assets/figmaAssets";
import Modal from "../../components/Modal";
import { useAuth } from "../../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoModal, setInfoModal] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!email.trim() || !password) {
      setErrorMsg("Please enter your email address and password.");
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      if (user.role === "tpo") {
        navigate("/tpo/dashboard", { replace: true });
      } else {
        setErrorMsg("Student portal is managed separately. Please sign in with a TPO account.");
      }
    } catch (err) {
      if (!err.response || err.response.status >= 500) {
        setErrorMsg(
          "Cannot reach the backend API server. Make sure FastAPI is running on port 8000."
        );
      } else {
        setErrorMsg(
          err.response?.data?.detail || "Unable to sign in. Please verify your credentials."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoCredentials = (demoEmail) => {
    setEmail(demoEmail);
    setPassword("Admin@123");
    setErrorMsg("");
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-white lg:h-screen lg:flex-row lg:overflow-hidden">
      {/* Left Brand & Illustration Panel */}
      <div className="flex w-full flex-col justify-between bg-[#172d4b] px-8 py-8 text-white lg:w-[52%] lg:px-[56px] lg:py-[40px]">
        <div>
          <div className="flex items-center gap-[12px]">
            <img
              src={FIGMA_ASSETS.loginLogo}
              alt="PlaceTrack logo"
              className="h-[36px] w-[36px]"
            />
            <span className="font-poppins text-[25px] font-semibold leading-[36px] text-white">
              PlaceTrack
            </span>
          </div>

          <h1 className="mt-8 max-w-[580px] font-poppins text-[34px] font-semibold leading-[44px] text-white xl:mt-10 xl:text-[42px] xl:leading-[54px]">
            Your career journey
            <br />
            starts here.
          </h1>
          <p className="mt-3 max-w-[560px] text-[16px] font-normal leading-[26px] text-[#c6d5e7] xl:text-[18px]">
            Connect. Apply. Track. Get placed.
          </p>
        </div>

        <div className="my-4 flex min-h-0 flex-1 items-center justify-center">
          <img
            src={FIGMA_ASSETS.loginIllustration}
            alt="Career journey illustration"
            className="max-h-[300px] w-full max-w-[520px] object-contain xl:max-h-[380px]"
          />
        </div>

        <p className="text-[14px] font-normal leading-[22px] text-[#c6d5e7]">
          One platform for students and placement teams.
        </p>
      </div>

      {/* Right Login Panel */}
      <div className="flex w-full items-center justify-center bg-white px-6 py-10 lg:w-[48%]">
        <form
          onSubmit={handleSubmit}
          className="flex w-full max-w-[420px] flex-col gap-[24px]"
        >
          <div className="flex flex-col gap-[6px]">
            <h2 className="font-poppins text-[30px] font-semibold leading-[40px] text-[#172d4b]">
              Welcome back!
            </h2>
            <p className="text-[15px] font-normal leading-[22px] text-[#64748b]">
              Sign in to continue to your PlaceTrack account.
            </p>
          </div>

          <div className="flex flex-col gap-[14px]">
            <div className="flex flex-col gap-[18px]">
              <div className="flex flex-col gap-[8px]">
                <label
                  htmlFor="login-email"
                  className="text-[14px] font-medium leading-[20px] text-[#172d4b]"
                >
                  Email address
                </label>
                <div className="flex h-[50px] items-center gap-2.5 rounded-[12px] border border-[#e5eaf1] bg-white px-[14px] transition-colors focus-within:border-[#315e91]">
                  <Mail className="h-[18px] w-[18px] shrink-0 text-[#64748b]" />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full bg-transparent text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-[8px]">
                <label
                  htmlFor="login-password"
                  className="text-[14px] font-medium leading-[20px] text-[#172d4b]"
                >
                  Password
                </label>
                <div className="flex h-[50px] items-center gap-2.5 rounded-[12px] border border-[#e5eaf1] bg-white px-[14px] transition-colors focus-within:border-[#315e91]">
                  <Lock className="h-[18px] w-[18px] shrink-0 text-[#64748b]" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full bg-transparent text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="shrink-0 text-[#64748b] hover:text-[#172d4b]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fillDemoCredentials("abhilasha@placetrack.edu")}
                  className="rounded-md bg-[#edf3fa] px-2.5 py-1 text-[11px] font-medium text-[#315e91] hover:bg-[#dce8f6]"
                >
                  Demo: Abhilasha
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoCredentials("alex.johnson@example.com")}
                  className="rounded-md bg-[#f1f5fa] px-2.5 py-1 text-[11px] font-medium text-[#64748b] hover:bg-[#e5edf6]"
                >
                  Demo: Alex
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  setInfoModal({
                    title: "Password Reset",
                    body: "Please contact the IMCC Placement Cell administrator to reset your institutional password.",
                  })
                }
                className="text-[13px] font-medium text-[#315e91] hover:underline"
              >
                Forgot password?
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-[8px] border border-[#e9b9c4] bg-[#fbeff2] px-4 py-3 text-[13px] text-[#a54356]">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col gap-[20px]">
            <button
              type="submit"
              disabled={submitting}
              className="flex h-[50px] w-full items-center justify-center rounded-[12px] bg-[#315e91] text-[15px] font-medium text-white shadow-[0px_4px_10px_0px_#172d4b1f] transition-all hover:bg-[#274d78] disabled:opacity-60"
            >
              {submitting ? "Signing In..." : "Sign In"}
            </button>

            <div className="flex items-center justify-center gap-[5px] text-[14px]">
              <span className="text-[#64748b]">Don&apos;t have an account?</span>
              <button
                type="button"
                onClick={() =>
                  setInfoModal({
                    title: "Account Registration",
                    body: "TPO officer accounts are provisioned by the institute. Student registration is handled via the student portal.",
                  })
                }
                className="font-medium text-[#315e91] hover:underline"
              >
                Register
              </button>
            </div>
          </div>
        </form>
      </div>

      <Modal open={Boolean(infoModal)} onClose={() => setInfoModal(null)} showClose>
        <h3 className="font-poppins text-[22px] font-semibold text-[#172d4b]">
          {infoModal?.title}
        </h3>
        <p className="mt-3 text-[14px] leading-[22px] text-[#64748b]">{infoModal?.body}</p>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={() => setInfoModal(null)}
            className="h-[40px] rounded-[6px] bg-[#315e91] px-5 text-[13px] font-medium text-white"
          >
            Got it
          </button>
        </div>
      </Modal>
    </div>
  );
}
