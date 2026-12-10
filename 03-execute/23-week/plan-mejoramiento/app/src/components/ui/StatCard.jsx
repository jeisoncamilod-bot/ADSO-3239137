/* ==========================================================
   PLANS ARCHIVE
   Reusable statistics card
   ========================================================== */

const NUMBER_FORMATTER = new Intl.NumberFormat("es-CO", {
  maximumFractionDigits: 2,
});

const CARD_VARIANTS = {
  default: {
    color: "#2563eb",
    background: "#eff6ff",
  },

  success: {
    color: "#15803d",
    background: "#dcfce7",
  },

  warning: {
    color: "#b45309",
    background: "#fef3c7",
  },

  danger: {
    color: "#b91c1c",
    background: "#fef2f2",
  },

  info: {
    color: "#0369a1",
    background: "#e0f2fe",
  },

  operator: {
    color: "#0f766e",
    background: "#ccfbf1",
  },

  neutral: {
    color: "#475569",
    background: "#f1f5f9",
  },
};

/* ==========================================================
   VALUE FORMATTING
   ========================================================== */

function formatValue(value) {
  if (value === null || value === undefined) {
    return "—";
  }

  if (typeof value === "number") {
    return Number.isFinite(value)
      ? NUMBER_FORMATTER.format(value)
      : "—";
  }

  if (typeof value === "string") {
    return value.trim() || "—";
  }

  return "—";
}

/* ==========================================================
   LOADING PLACEHOLDER
   ========================================================== */

function StatCardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Cargando indicador"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        marginTop: "16px",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "block",
          width: "45%",
          height: "34px",
          borderRadius: "6px",
          background: "#e2e8f0",
        }}
      />

      <span
        aria-hidden="true"
        style={{
          display: "block",
          width: "80%",
          height: "12px",
          borderRadius: "4px",
          background: "#f1f5f9",
        }}
      />
    </div>
  );
}

/* ==========================================================
   STATISTICS CARD COMPONENT
   ========================================================== */

export default function StatCard({
  title,
  value,
  description,
  icon,
  variant = "default",
  loading = false,
  unit,
}) {
  const selectedVariant =
    CARD_VARIANTS[variant] || CARD_VARIANTS.default;

  const formattedValue = formatValue(value);

  const hasCustomVariant = variant !== "default";

  const hasValue = formattedValue !== "—";

  return (
    <article
      className="pa-stat-card"
      aria-label={title || "Indicador estadístico"}
      aria-busy={loading}
      style={{
        borderTop: hasCustomVariant
          ? `3px solid ${selectedVariant.color}`
          : undefined,
      }}
    >
      {/* Card header */}

      <div className="pa-stat-card__top">
        <span className="pa-stat-card__title">
          {title || "Indicador"}
        </span>

        {icon && (
          <span
            aria-hidden="true"
            style={{
              color: hasCustomVariant
                ? selectedVariant.color
                : undefined,

              background: hasCustomVariant
                ? selectedVariant.background
                : undefined,
            }}
          >
            {icon}
          </span>
        )}
      </div>

      {/* Loading state */}

      {loading ? (
        <StatCardSkeleton />
      ) : (
        <>
          {/* Main statistical value */}

          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              flexWrap: "wrap",
              gap: "6px",
              minWidth: 0,
            }}
          >
            <strong
              className="pa-stat-card__value"
              style={{
                color: hasCustomVariant
                  ? selectedVariant.color
                  : undefined,
              }}
            >
              {formattedValue}
            </strong>

            {unit && hasValue && (
              <span
                style={{
                  color: "var(--color-text-secondary)",
                  fontSize: "12px",
                  fontWeight: 500,
                }}
              >
                {unit}
              </span>
            )}
          </div>

          {/* Additional indicator information */}

          {description && (
            <p className="pa-stat-card__description">
              {description}
            </p>
          )}
        </>
      )}
    </article>
  );
}