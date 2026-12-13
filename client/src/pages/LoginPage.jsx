import { useState } from "react";
import { AlertCircle, ArrowRight, Mail } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import AuthLayout from "../components/AuthLayout.jsx";
import Logo from "../components/Logo.jsx";
import PasswordField from "../components/forms/PasswordField.jsx";
import Spinner from "../components/Spinner.jsx";
import TextField from "../components/forms/TextField.jsx";
import { useAuth } from "../context/auth-context.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";
import { validateLogin } from "../utils/validation.js";

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useDocumentTitle("Sign in");

  const from = location.state?.from;
  const requestedPath =
    from?.pathname && !["/login", "/register"].includes(from.pathname)
      ? `${from.pathname}${from.search ?? ""}`
      : "/dashboard";

  const updateField = (field) => (event) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setBanner("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const clientErrors = validateLogin(form);

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    setBanner("");

    try {
      await login({
        email: form.email.trim(),
        password: form.password,
      });
      navigate(requestedPath, { replace: true });
    } catch (error) {
      const apiError = getApiError(
        error,
        "We couldn’t sign you in. Please try again.",
      );
      const hasFieldErrors = Object.keys(apiError.fieldErrors).length > 0;

      if (hasFieldErrors) {
        setErrors(apiError.fieldErrors);
      }

      setBanner(
        hasFieldErrors ? "Please review the highlighted fields." : apiError.message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-mobile-brand">
        <Logo theme="light" />
      </div>

      <header className="auth-header">
        <span className="auth-eyebrow">Welcome back</span>
        <h1>Sign in to TeamFlow</h1>
        <p>Pick up where your team left off.</p>
      </header>

      {banner && (
        <div className="alert alert--error" role="alert">
          <AlertCircle size={18} />
          <span>{banner}</span>
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <TextField
          id="email"
          label="Email address"
          icon={Mail}
          type="email"
          name="email"
          value={form.email}
          onChange={updateField("email")}
          error={errors.email}
          placeholder="you@company.com"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck="false"
          inputMode="email"
          required
        />

        <PasswordField
          id="password"
          label="Password"
          name="password"
          value={form.password}
          onChange={updateField("password")}
          error={errors.password}
          placeholder="Enter your password"
          autoComplete="current-password"
          required
        />

        <button
          type="submit"
          className="btn btn-primary btn-lg btn-block"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Spinner size={18} />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>

      <p className="auth-switch">
        New to TeamFlow? <Link to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
