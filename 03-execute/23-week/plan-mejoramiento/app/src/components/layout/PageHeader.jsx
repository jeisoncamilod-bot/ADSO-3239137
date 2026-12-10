// =====================================================
// PLANS ARCHIVE
// REUSABLE PAGE HEADER COMPONENT
// =====================================================

const HEADER_VARIANTS = {
  default: {
    color: "#2563eb",
    background: "#eff6ff",
    border: "#bfdbfe",
  },

  admin: {
    color: "#1d4ed8",
    background: "#eff6ff",
    border: "#bfdbfe",
  },

  operator: {
    color: "#0f766e",
    background: "#f0fdfa",
    border: "#99f6e4",
  },

  success: {
    color: "#15803d",
    background: "#f0fdf4",
    border: "#bbf7d0",
  },

  warning: {
    color: "#b45309",
    background: "#fffbeb",
    border: "#fde68a",
  },

  danger: {
    color: "#b91c1c",
    background: "#fef2f2",
    border: "#fecaca",
  },

  info: {
    color: "#0369a1",
    background: "#f0f9ff",
    border: "#bae6fd",
  },

  neutral: {
    color: "#475569",
    background: "#f8fafc",
    border: "#cbd5e1",
  },
};

// =====================================================
// COMPONENT STYLES
// =====================================================

const STYLES = {
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "20px",
    padding: "24px",
    backgroundColor: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
    marginBottom: "24px",
    boxSizing: "border-box",
  },

  content: {
    display: "flex",
    alignItems: "flex-start",
    gap: "16px",
    flex: "1 1 280px",
    minWidth: 0,
  },

  textContent: {
    flex: 1,
    minWidth: 0,
  },

  icon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "52px",
    height: "52px",
    borderRadius: "12px",
    fontSize: "26px",
    flexShrink: 0,
  },

  eyebrow: {
    display: "block",
    marginBottom: "6px",
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "1.2px",
    textTransform: "uppercase",
    lineHeight: 1.5,
  },

  title: {
    margin: 0,
    fontSize: "clamp(22px, 3vw, 28px)",
    fontWeight: 700,
    lineHeight: 1.3,
    color: "#172b4d",
    overflowWrap: "anywhere",
  },

  subtitle: {
    margin: "8px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
    overflowWrap: "anywhere",
  },

  actions: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-start",
    flexWrap: "wrap",
    gap: "10px",
    maxWidth: "100%",
  },
};

// =====================================================
// VARIANT RESOLUTION
// =====================================================

function getHeaderVariant(variant) {
  if (
    typeof variant === "string" &&
    Object.prototype.hasOwnProperty.call(
      HEADER_VARIANTS,
      variant
    )
  ) {
    return HEADER_VARIANTS[variant];
  }

  return HEADER_VARIANTS.default;
}

// =====================================================
// MAIN PAGE HEADER COMPONENT
// =====================================================

export default function PageHeader({
  title,
  subtitle,
  actions,
  icon,
  eyebrow,
  variant = "default",
  headingLevel = 1,
}) {
  const colors = getHeaderVariant(variant);

  const hasTitle =
    title !== null &&
    title !== undefined &&
    title !== "";

  const displayTitle = hasTitle
    ? title
    : "Plans Archive";

  const validHeadingLevels = [
    1,
    2,
    3,
    4,
    5,
    6,
  ];

  const Heading = validHeadingLevels.includes(
    headingLevel
  )
    ? `h${headingLevel}`
    : "h1";

  return (
    <header
      className="pa-page-header"
      data-variant={variant}
      style={{
        ...STYLES.header,
        borderLeft: `4px solid ${colors.color}`,
      }}
    >
      {/* Page identification */}

      <div
        className="pa-page-header__content"
        style={STYLES.content}
      >
        {/* Module icon */}

        {icon && (
          <span
            className="pa-page-header__icon"
            aria-hidden="true"
            style={{
              ...STYLES.icon,
              color: colors.color,
              backgroundColor: colors.background,
              border: `1px solid ${colors.border}`,
            }}
          >
            {icon}
          </span>
        )}

        {/* Page title and description */}

        <div
          className="pa-page-header__text"
          style={STYLES.textContent}
        >
          {eyebrow && (
            <span
              className="pa-page-header__eyebrow"
              style={{
                ...STYLES.eyebrow,
                color: colors.color,
              }}
            >
              {eyebrow}
            </span>
          )}

          <Heading
            className="pa-page-header__title"
            style={STYLES.title}
          >
            {displayTitle}
          </Heading>

          {subtitle && (
            <p
              className="pa-page-header__subtitle"
              style={STYLES.subtitle}
            >
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Page action buttons */}

      {actions && (
        <div
          className="pa-page-header__actions"
          role="group"
          aria-label="Acciones de la página"
          style={STYLES.actions}
        >
          {actions}
        </div>
      )}
    </header>
  );
}