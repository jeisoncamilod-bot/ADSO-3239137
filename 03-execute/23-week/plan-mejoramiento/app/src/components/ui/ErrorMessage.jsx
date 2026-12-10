import { useRef, useState } from "react";

// =====================================================
// PLANS ARCHIVE
// REUSABLE SYSTEM MESSAGE COMPONENT
// =====================================================

const MESSAGE_VARIANTS = {
  error: {
    title: "Ha ocurrido un error",
    color: "#b91c1c",
    textColor: "#991b1b",
    background: "#fef2f2",
    border: "#fecaca",
    iconBackground: "#fee2e2",
  },

  warning: {
    title: "Atención",
    color: "#b45309",
    textColor: "#92400e",
    background: "#fffbeb",
    border: "#fde68a",
    iconBackground: "#fef3c7",
  },

  info: {
    title: "Información del sistema",
    color: "#0369a1",
    textColor: "#075985",
    background: "#f0f9ff",
    border: "#bae6fd",
    iconBackground: "#e0f2fe",
  },

  success: {
    title: "Operación completada",
    color: "#15803d",
    textColor: "#166534",
    background: "#f0fdf4",
    border: "#bbf7d0",
    iconBackground: "#dcfce7",
  },
};

// =====================================================
// COMPONENT STYLES
// =====================================================

const STYLES = {
  container: {
    display: "flex",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: "14px",
    width: "100%",
    boxSizing: "border-box",
    padding: "18px",
    marginBottom: "20px",
    borderRadius: "12px",
    lineHeight: 1.6,
    boxShadow: "none",
  },

  iconContainer: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "42px",
    height: "42px",
    flexShrink: 0,
    borderRadius: "10px",
  },

  content: {
    flex: "1 1 180px",
    minWidth: 0,
  },

  title: {
    display: "block",
    margin: "0 0 5px",
    fontSize: "15px",
    fontWeight: 700,
    lineHeight: 1.5,
  },

  message: {
    margin: 0,
    fontSize: "14px",
    lineHeight: 1.7,
    overflowWrap: "anywhere",
    whiteSpace: "pre-wrap",
  },

  details: {
    marginTop: "10px",
    fontSize: "12px",
    lineHeight: 1.6,
    overflowWrap: "anywhere",
  },

  actions: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "14px",
  },

  retryButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    minHeight: "36px",
    padding: "8px 14px",
    borderRadius: "8px",
    backgroundColor: "#ffffff",
    fontSize: "13px",
    fontWeight: 600,
    lineHeight: 1.4,
  },

  closeButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "32px",
    minWidth: "32px",
    height: "32px",
    minHeight: "32px",
    padding: 0,
    flexShrink: 0,
    border: "none",
    borderRadius: "8px",
    backgroundColor: "transparent",
  },
};

// =====================================================
// MESSAGE HELPERS
// =====================================================

function getVariant(variant) {
  return Object.prototype.hasOwnProperty.call(
    MESSAGE_VARIANTS,
    variant
  )
    ? variant
    : "error";
}

function normalizeMessage(message) {
  if (typeof message === "string") {
    return message.trim();
  }

  if (message instanceof Error) {
    return message.message.trim();
  }

  return "";
}

// =====================================================
// SEMANTIC MESSAGE ICON
// =====================================================

function MessageIcon({ variant }) {
  const commonProperties = {
    width: 23,
    height: 23,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  if (variant === "warning") {
    return (
      <svg {...commonProperties}>
        <path d="M10.3 3.9 2.5 17.5A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.5L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4" />
        <path d="M12 16h.01" />
      </svg>
    );
  }

  if (variant === "success") {
    return (
      <svg {...commonProperties}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 3 3 5-6" />
      </svg>
    );
  }

  if (variant === "info") {
    return (
      <svg {...commonProperties}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5" />
        <path d="M12 8h.01" />
      </svg>
    );
  }

  return (
    <svg {...commonProperties}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6" />
      <path d="M12 16h.01" />
    </svg>
  );
}

// =====================================================
// RETRY ICON
// =====================================================

function RetryIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 11a8 8 0 1 0-2.3 6" />
      <path d="M20 4v7h-7" />
    </svg>
  );
}

// =====================================================
// CLOSE ICON
// =====================================================

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="m6 6 12 12" />
      <path d="M18 6 6 18" />
    </svg>
  );
}

// =====================================================
// MAIN SYSTEM MESSAGE COMPONENT
// =====================================================

export default function ErrorMessage({
  message,
  title,
  details,
  variant = "error",
  onRetry,
  onDismiss,
  retryLabel = "Reintentar",
  loading = false,
  disabled = false,
  className = "",
}) {
  const [retrying, setRetrying] = useState(false);

  const [retryError, setRetryError] = useState(null);

  const retryRef = useRef(false);

  const normalizedMessage = normalizeMessage(message);

  const normalizedDetails = normalizeMessage(details);

  const selectedVariant = getVariant(variant);

  const configuration =
    MESSAGE_VARIANTS[selectedVariant];

  const messageTitle =
    normalizeMessage(title) ||
    configuration.title;

  const busy = loading || retrying;

  const canRetry =
    typeof onRetry === "function";

  const canDismiss =
    typeof onDismiss === "function";

  const isUrgent =
    selectedVariant === "error" ||
    selectedVariant === "warning";

  const visibleRetryError =
    retryError?.source === normalizedMessage
      ? retryError.message
      : "";

  // ===================================================
  // RETRY OPERATION
  // ===================================================

  async function handleRetry() {
    if (
      !canRetry ||
      disabled ||
      busy ||
      retryRef.current
    ) {
      return;
    }

    retryRef.current = true;

    setRetrying(true);
    setRetryError(null);

    try {
      await onRetry();
    } catch {
      setRetryError({
        source: normalizedMessage,
        message:
          "No fue posible completar el reintento. Intenta nuevamente.",
      });
    } finally {
      retryRef.current = false;
      setRetrying(false);
    }
  }

  // ===================================================
  // DISMISS OPERATION
  // ===================================================

  function handleDismiss() {
    if (
      !canDismiss ||
      disabled ||
      busy ||
      retryRef.current
    ) {
      return;
    }

    setRetryError(null);

    onDismiss();
  }

  // Do not render empty system messages.

  if (!normalizedMessage) {
    return null;
  }

  // ===================================================
  // MESSAGE INTERFACE
  // ===================================================

  return (
    <div
      className={
        `pa-error-message ${className}`.trim()
      }
      data-variant={selectedVariant}
      role={isUrgent ? "alert" : "status"}
      aria-atomic="true"
      style={{
        ...STYLES.container,
        color: configuration.textColor,
        backgroundColor: configuration.background,
        border: `1px solid ${configuration.border}`,
        borderLeft: `4px solid ${configuration.color}`,
      }}
    >
      {/* Semantic message icon */}

      <span
        style={{
          ...STYLES.iconContainer,
          color: configuration.color,
          backgroundColor:
            configuration.iconBackground,
        }}
      >
        <MessageIcon variant={selectedVariant} />
      </span>

      {/* Message content */}

      <div style={STYLES.content}>
        <strong
          style={{
            ...STYLES.title,
            color: configuration.textColor,
          }}
        >
          {messageTitle}
        </strong>

        <p style={STYLES.message}>
          {normalizedMessage}
        </p>

        {/* Optional additional information */}

        {normalizedDetails && (
          <div style={STYLES.details}>
            {normalizedDetails}
          </div>
        )}

        {/* Retry failure message */}

        {visibleRetryError && (
          <p
            style={{
              marginTop: "10px",
              marginBottom: 0,
              color: "#b91c1c",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            {visibleRetryError}
          </p>
        )}

        {/* Optional retry action */}

        {canRetry && (
          <div style={STYLES.actions}>
            <button
              type="button"
              className="pa-secondary-button"
              onClick={handleRetry}
              disabled={disabled || busy}
              aria-busy={busy}
              style={{
                ...STYLES.retryButton,
                color: configuration.color,
                border:
                  `1px solid ${configuration.border}`,
                cursor:
                  disabled || busy
                    ? "not-allowed"
                    : "pointer",
                opacity:
                  disabled || busy
                    ? 0.65
                    : 1,
              }}
            >
              <RetryIcon />

              {busy
                ? "Reintentando..."
                : retryLabel}
            </button>
          </div>
        )}
      </div>

      {/* Optional dismiss action */}

      {canDismiss && (
        <button
          type="button"
          className="pa-message-close"
          onClick={handleDismiss}
          disabled={disabled || busy}
          aria-label="Cerrar mensaje"
          title="Cerrar mensaje"
          style={{
            ...STYLES.closeButton,
            color: configuration.color,
            cursor:
              disabled || busy
                ? "not-allowed"
                : "pointer",
            opacity:
              disabled || busy
                ? 0.65
                : 1,
          }}
        >
          <CloseIcon />
        </button>
      )}
    </div>
  );
}