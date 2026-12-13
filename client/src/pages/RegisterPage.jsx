import { useState } from "react";
import { AlertCircle, ArrowRight, Mail, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import AuthLayout from "../components/AuthLayout.jsx";
import Logo from "../components/Logo.jsx";
import PasswordField from "../components/forms/PasswordField.jsx";
import Spinner from "../components/Spinner.jsx";
import TextField from "../components/forms/TextField.jsx";
import { useAuth } from "../context/auth-context.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";
import { validateRegistration } from "../utils/validation.js";

const initialForm = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

export default function RegisterPage() {
  const { register } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useDocumentTitle("Create account");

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
    const clientErrors = validateRegistration(form);

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    setBanner("");

    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate(requestedPath, { replace: true });
    } catch (error) {
      const apiError = getApiError(
        error,
        "We couldn’t create your account. Please try again.",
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
        <span className="auth-eyebrow">Get started</span>
        <h1>Create your account</h1>
        <p>Set up your TeamFlow workspace in under a minute.</p>
      </header>

      {banner && (
        <div className="alert alert--error" role="alert">
          <AlertCircle size={18} />
          <span>{banner}</span>
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <TextField
          id="name"
          label="Full name"
          icon={UserRound}
          type="text"
          name="name"
          value={form.name}
          onChange={updateField("name")}
          error={errors.name}
          placeholder="Alex Morgan"
          autoComplete="name"
          maxLength={80}
          required
        />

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
          hint="At least 8 characters with a letter and a number."
          placeholder="Create a password"
          autoComplete="new-password"
          required
        />

        <PasswordField
          id="confirmPassword"
          label="Confirm password"
          name="confirmPassword"
          value={form.confirmPassword}
          onChange={updateField("confirmPassword")}
          error={errors.confirmPassword}
          placeholder="Repeat your password"
          autoComplete="new-password"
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
              Creating account…
            </>
          ) : (
            <>
              Create account
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
