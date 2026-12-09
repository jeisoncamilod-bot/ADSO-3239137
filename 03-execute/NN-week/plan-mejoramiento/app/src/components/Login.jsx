
import { useRef, useState } from "react";
import { login } from "../services/auth";

/* ==========================================================
   PLANS ARCHIVE
   Authentication component
   ========================================================== */

const INITIAL_FORM = {
  email: "",
  password: "",
};

const COPYRIGHT_YEAR = new Date().getFullYear();

/* ==========================================================
   FORM VALIDATION
   ========================================================== */

function validateForm(email, password) {
  const errors = {};
  const normalizedEmail = email.trim();

  if (!normalizedEmail) {
    errors.email = "Ingresa tu correo electrónico.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    errors.email = "Ingresa un correo electrónico válido.";
  }

  if (!password) {
    errors.password = "Ingresa tu contraseña.";
  }

  return errors;
}

/* ==========================================================
   AUTHENTICATION ERROR HANDLING
   ========================================================== */

function getAuthenticationError(error) {
  switch (error?.status) {
    case 401:
    case 422:
      return "El correo electrónico o la contraseña son incorrectos.";

    case 403:
      return "Tu cuenta no tiene autorización para acceder al sistema.";

    case 429:
      return "Demasiados intentos de acceso. Espera un momento antes de volver a intentarlo.";

    case 500:
    case 502:
    case 503:
    case 504:
      return "El servicio de autenticación no está disponible temporalmente.";

    default:
      return "No fue posible iniciar sesión. Verifica tu conexión e inténtalo nuevamente.";
  }
}

/* ==========================================================
   APPLICATION LOGO
   ========================================================== */

function ArchiveLogo() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 3h9l5 5v13H6z" />
      <path d="M14 3v6h6" />
      <path d="M9 13h8" />
      <path d="M9 17h8" />
      <path d="M3 6v12" />
    </svg>
  );
}

/* ==========================================================
   PASSWORD VISIBILITY ICON
   ========================================================== */

function PasswordIcon({ visible }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {visible ? (
        <>
          <path d="m3 3 18 18" />
          <path d="M10.6 10.7a2 2 0 0 0 2.7 2.7" />
          <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6 0 10 7 10 7a15.5 15.5 0 0 1-3 3.8" />
          <path d="M6.2 6.2C3.5 8.1 2 12 2 12s4 7 10 7a10 10 0 0 0 5-1.5" />
        </>
      ) : (
        <>
          <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

/* ==========================================================
   LOCK ICON
   ========================================================== */

function LockIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      <path d="M12 14v3" />
    </svg>
  );
}

/* ==========================================================
   LOGIN COMPONENT
   ========================================================== */

export default function Login({ onLogin }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const submittingRef = useRef(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  /* Update form values and clear previous field errors. */

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setFieldErrors((previous) => ({
      ...previous,
      [name]: "",
    }));

    setError("");
  }

  /* Toggle password visibility. */

  function togglePasswordVisibility() {
    setShowPassword((previous) => !previous);
  }

  /* Validate credentials and authenticate the user. */

  async function handleSubmit(event) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    setError("");

    const normalizedEmail = form.email.trim();

    const validationErrors = validateForm(
      normalizedEmail,
      form.password
    );

    setFieldErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      if (validationErrors.email) {
        emailRef.current?.focus();
      } else if (validationErrors.password) {
        passwordRef.current?.focus();
      }

      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setShowPassword(false);

    try {
      const user = await login(
        normalizedEmail,
        form.password
      );

      setForm(INITIAL_FORM);
      setFieldErrors({});
      setError("");

      onLogin(user);
    } catch (authenticationError) {
      setError(
        getAuthenticationError(authenticationError)
      );

      setForm((previous) => ({
        ...previous,
        password: "",
      }));
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  /* ========================================================
     AUTHENTICATION INTERFACE
     ======================================================== */

  return (
    <div className="login-container">
      <section
        className="login-card"
        aria-labelledby="login-title"
        aria-busy={loading}
      >
        {/* Application branding */}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginBottom: "28px",
          }}
        >
          <div className="pa-brand-icon">
            <ArchiveLogo />
          </div>

          <div>
            <strong
              style={{
                display: "block",
                fontSize: "20px",
                color: "var(--color-text)",
              }}
            >
              Plans Archive
            </strong>

            <small
              style={{
                color: "var(--color-text-secondary)",
              }}
            >
              Gestión documental de ingeniería
            </small>
          </div>
        </div>

        {/* Authentication heading */}

        <span className="pa-eyebrow">
          PORTAL DE ACCESO
        </span>

        <h2 id="login-title">
          Iniciar sesión
        </h2>

        <p>
          Ingresa tus credenciales para acceder a las
          funcionalidades autorizadas de Plans Archive.
        </p>

        {/* Authentication feedback */}

        {error && (
          <div
            className="error"
            role="alert"
            style={{
              marginBottom: "20px",
            }}
          >
            <strong>
              No se pudo iniciar sesión
            </strong>

            <div
              style={{
                marginTop: "6px",
                lineHeight: "1.6",
              }}
            >
              {error}
            </div>
          </div>
        )}

        {/* Authentication form */}

        <form
          onSubmit={handleSubmit}
          noValidate
        >
          {/* Email field */}

          <label htmlFor="login-email">
            Correo electrónico

            <input
              ref={emailRef}
              id="login-email"
              name="email"
              type="email"
              placeholder="usuario@ejemplo.com"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              disabled={loading}
              value={form.email}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email
                  ? "login-email-error"
                  : undefined
              }
              style={{
                borderColor: fieldErrors.email
                  ? "var(--color-danger)"
                  : undefined,
              }}
            />

            {fieldErrors.email && (
              <small
                id="login-email-error"
                role="alert"
                style={{
                  color: "var(--color-danger)",
                  fontWeight: 400,
                }}
              >
                {fieldErrors.email}
              </small>
            )}
          </label>

          {/* Password field */}

          <div>
            <label htmlFor="login-password">
              Contraseña
            </label>

            <div
              style={{
                position: "relative",
                marginTop: "8px",
              }}
            >
              <input
                ref={passwordRef}
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Ingresa tu contraseña"
                autoComplete="current-password"
                required
                disabled={loading}
                value={form.password}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password
                    ? "login-password-error"
                    : undefined
                }
                style={{
                  paddingRight: "48px",
                  borderColor: fieldErrors.password
                    ? "var(--color-danger)"
                    : undefined,
                }}
              />

              <button
                type="button"
                onClick={togglePasswordVisibility}
                disabled={loading}
                aria-label={
                  showPassword
                    ? "Ocultar contraseña"
                    : "Mostrar contraseña"
                }
                aria-controls="login-password"
                title={
                  showPassword
                    ? "Ocultar contraseña"
                    : "Mostrar contraseña"
                }
                style={{
                  position: "absolute",
                  top: "50%",
                  right: "6px",
                  transform: "translateY(-50%)",
                  display: "grid",
                  placeItems: "center",
                  width: "36px",
                  height: "36px",
                  minHeight: "36px",
                  padding: 0,
                  margin: 0,
                  background: "transparent",
                  border: "none",
                  borderRadius: "6px",
                  boxShadow: "none",
                  color: "var(--color-text-secondary)",
                }}
              >
                <PasswordIcon visible={showPassword} />
              </button>
            </div>

            {fieldErrors.password && (
              <small
                id="login-password-error"
                role="alert"
                style={{
                  display: "block",
                  marginTop: "8px",
                  color: "var(--color-danger)",
                }}
              >
                {fieldErrors.password}
              </small>
            )}
          </div>

          {/* Submit button */}

          <button
            type="submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <span
                  className="pa-loading-state__spinner"
                  aria-hidden="true"
                  style={{
                    width: "18px",
                    height: "18px",
                    borderWidth: "2px",
                    borderColor: "rgba(255, 255, 255, 0.4)",
                    borderTopColor: "#ffffff",
                  }}
                />

                <span>Verificando credenciales...</span>
              </>
            ) : (
              <>
                <LockIcon />
                <span>Iniciar sesión</span>
              </>
            )}
          </button>

          <span
            role="status"
            aria-live="polite"
            style={{
              position: "absolute",
              width: "1px",
              height: "1px",
              overflow: "hidden",
              clipPath: "inset(50%)",
              whiteSpace: "nowrap",
            }}
          >
            {loading
              ? "Autenticación en progreso."
              : ""}
          </span>
        </form>

        {/* Access information */}

        <div
          style={{
            marginTop: "26px",
            padding: "16px",
            borderRadius: "10px",
            border: "1px solid var(--color-border)",
            background: "var(--color-surface-secondary, #f8fafc)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "8px",
              color: "var(--color-text)",
              fontWeight: 600,
              fontSize: "13px",
            }}
          >
            <LockIcon />
            Acceso autorizado
          </div>

          <div
            style={{
              fontSize: "12px",
              color: "var(--color-text-secondary)",
              lineHeight: "1.7",
            }}
          >
            Portal destinado al personal administrativo
            y operativo autorizado. Las funcionalidades
            disponibles dependen del rol asignado a tu cuenta.
          </div>
        </div>

        {/* Application footer */}

        <footer
          style={{
            marginTop: "24px",
            paddingTop: "18px",
            borderTop: "1px solid var(--color-border)",
            textAlign: "center",
          }}
        >
          <small
            style={{
              display: "block",
              color: "var(--color-text-secondary)",
              lineHeight: "1.7",
            }}
          >
            Plans Archive &copy; {COPYRIGHT_YEAR}
          </small>

          <small
            style={{
              display: "block",
              marginTop: "4px",
              color: "var(--color-text-secondary)",
              fontSize: "11px",
            }}
          >
            Sistema de gestión de planos de ingeniería
          </small>
        </footer>
      </section>
    </div>
  );
}
