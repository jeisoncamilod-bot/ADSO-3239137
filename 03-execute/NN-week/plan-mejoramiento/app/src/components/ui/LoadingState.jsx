// =====================================================
// PLANS ARCHIVE
// REUSABLE LOADING STATE COMPONENT
// =====================================================

const DEFAULT_MESSAGE = "Cargando información...";

const DEFAULT_DESCRIPTION =
  "Estamos procesando la información solicitada.";

const LOADING_VARIANTS = {
  default: "#2563eb",
  admin: "#1d4ed8",
  operator: "#0f766e",
  success: "#15803d",
  neutral: "#64748b",
};

const LOADING_SIZES = {
  small: {
    spinner: 24,
    padding: 16,
    title: 14,
    description: 12,
  },

  medium: {
    spinner: 42,
    padding: 32,
    title: 17,
    description: 13,
  },

  large: {
    spinner: 56,
    padding: 48,
    title: 20,
    description: 14,
  },
};

const LOADING_MODES = [
  "spinner",
  "cards",
  "table",
];

// =====================================================
// COMPONENT STYLES
// =====================================================

const STYLES = {
  container: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "16px",
    width: "100%",
    boxSizing: "border-box",
    borderRadius: "14px",
    textAlign: "center",
  },

  content: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    width: "100%",
  },

  title: {
    margin: 0,
    color: "#172b4d",
    fontWeight: 700,
    lineHeight: 1.5,
    overflowWrap: "anywhere",
  },

  description: {
    margin: 0,
    maxWidth: "420px",
    color: "#64748b",
    lineHeight: 1.7,
    overflowWrap: "anywhere",
  },

  progressContainer: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    width: "100%",
    maxWidth: "340px",
    marginTop: "8px",
  },

  skeleton: {
    display: "block",
    backgroundColor: "#e2e8f0",
    borderRadius: "6px",
  },

  skeletonCard: {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    padding: "20px",
    minHeight: "130px",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    backgroundColor: "#ffffff",
    boxSizing: "border-box",
  },
};

// =====================================================
// GENERAL HELPERS
// =====================================================

function getVariantColor(variant) {
  return Object.prototype.hasOwnProperty.call(
    LOADING_VARIANTS,
    variant
  )
    ? LOADING_VARIANTS[variant]
    : LOADING_VARIANTS.default;
}

function getSizeConfiguration(size) {
  return Object.prototype.hasOwnProperty.call(
    LOADING_SIZES,
    size
  )
    ? LOADING_SIZES[size]
    : LOADING_SIZES.medium;
}

function normalizeText(value, fallback = "") {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : fallback;
}

function normalizeProgress(value) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return null;
  }

  return Math.round(
    Math.min(100, Math.max(0, value))
  );
}

function normalizeCount(value, fallback, maximum) {
  if (
    !Number.isSafeInteger(value) ||
    value <= 0
  ) {
    return fallback;
  }

  return Math.min(value, maximum);
}

function normalizeMode(mode) {
  return LOADING_MODES.includes(mode)
    ? mode
    : "spinner";
}

// =====================================================
// LOADING SPINNER
// =====================================================

function LoadingSpinner({
  color,
  size,
}) {
  return (
    <span
      className="pa-loading-state__spinner"
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: `${size}px`,
        height: `${size}px`,
        flexShrink: 0,
        boxSizing: "border-box",
        border: "3px solid #e2e8f0",
        borderTopColor: color,
        borderRadius: "50%",
      }}
    />
  );
}

// =====================================================
// LOADING PROGRESS
// =====================================================

function LoadingProgress({
  progress,
  color,
}) {
  return (
    <div style={STYLES.progressContainer}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          fontSize: "13px",
          color: "#64748b",
        }}
      >
        <span>Progreso de carga</span>

        <strong
          style={{
            color,
            fontSize: "14px",
          }}
        >
          {progress}%
        </strong>
      </div>

      <progress
        value={progress}
        max={100}
        aria-label="Progreso de carga"
        style={{
          display: "block",
          width: "100%",
          height: "10px",
          accentColor: color,
        }}
      />
    </div>
  );
}

// =====================================================
// REUSABLE SKELETON LINE
// =====================================================

function SkeletonLine({
  width = "100%",
  height = 12,
}) {
  return (
    <span
      style={{
        ...STYLES.skeleton,
        width,
        height: `${height}px`,
      }}
    />
  );
}

// =====================================================
// STATISTICS CARD SKELETON
// =====================================================

function CardSkeleton() {
  return (
    <div style={STYLES.skeletonCard}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <SkeletonLine
          width="60%"
          height={12}
        />

        <span
          style={{
            ...STYLES.skeleton,
            width: "36px",
            height: "36px",
            flexShrink: 0,
            borderRadius: "10px",
          }}
        />
      </div>

      <SkeletonLine
        width="35%"
        height={28}
      />

      <SkeletonLine
        width="80%"
        height={10}
      />
    </div>
  );
}

// =====================================================
// STATISTICS GRID SKELETON
// =====================================================

function CardsSkeleton({ count }) {
  return (
    <div
      aria-hidden="true"
      style={{
        display: "grid",
        gridTemplateColumns:
          "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
        gap: "16px",
        width: "100%",
      }}
    >
      {Array.from(
        { length: count },
        (_, index) => (
          <CardSkeleton key={index} />
        )
      )}
    </div>
  );
}

// =====================================================
// TABLE SKELETON
// =====================================================

function TableSkeleton({
  rows,
  columns,
}) {
  const gridColumns =
    `repeat(${columns}, minmax(0, 1fr))`;

  return (
    <div
      aria-hidden="true"
      style={{
        width: "100%",
        overflowX: "auto",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        backgroundColor: "#ffffff",
      }}
    >
      <div
        style={{
          minWidth: `${columns * 100}px`,
        }}
      >
        {/* Table header skeleton */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: gridColumns,
            gap: "16px",
            padding: "18px",
            backgroundColor: "#f8fafc",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          {Array.from(
            { length: columns },
            (_, index) => (
              <SkeletonLine
                key={index}
                width="70%"
                height={12}
              />
            )
          )}
        </div>

        {/* Table row skeletons */}

        {Array.from(
          { length: rows },
          (_, rowIndex) => (
            <div
              key={rowIndex}
              style={{
                display: "grid",
                gridTemplateColumns: gridColumns,
                alignItems: "center",
                gap: "16px",
                minHeight: "54px",
                padding: "16px 18px",
                boxSizing: "border-box",
                borderBottom:
                  rowIndex < rows - 1
                    ? "1px solid #f1f5f9"
                    : "none",
              }}
            >
              {Array.from(
                { length: columns },
                (_, columnIndex) => (
                  <SkeletonLine
                    key={columnIndex}
                    width={
                      columnIndex === 0
                        ? "50%"
                        : columnIndex % 2 === 0
                          ? "85%"
                          : "65%"
                    }
                    height={12}
                  />
                )
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
}

// =====================================================
// MAIN LOADING STATE COMPONENT
// =====================================================

export default function LoadingState({
  message = DEFAULT_MESSAGE,
  description = DEFAULT_DESCRIPTION,
  variant = "default",
  size = "medium",
  mode = "spinner",
  progress = null,
  count = 4,
  rows = 5,
  columns = 5,
  fullPage = false,
  className = "",
}) {
  // ===================================================
  // NORMALIZED CONFIGURATION
  // ===================================================

  const color = getVariantColor(variant);

  const configuration =
    getSizeConfiguration(size);

  const selectedMode = normalizeMode(mode);

  const normalizedMessage = normalizeText(
    message,
    DEFAULT_MESSAGE
  );

  const normalizedDescription =
    normalizeText(description);

  const normalizedProgress =
    normalizeProgress(progress);

  const cardCount = normalizeCount(
    count,
    4,
    12
  );

  const rowCount = normalizeCount(
    rows,
    5,
    20
  );

  const columnCount = normalizeCount(
    columns,
    5,
    10
  );

  // ===================================================
  // LOADING STATE INTERFACE
  // ===================================================

  return (
    <div
      className={
        `pa-loading-state ${className}`.trim()
      }
      data-variant={variant}
      data-mode={selectedMode}
      data-size={size}
      style={{
        ...STYLES.container,
        padding: `${configuration.padding}px`,
        minHeight: fullPage
          ? "100dvh"
          : selectedMode === "spinner"
            ? "140px"
            : "auto",
        backgroundColor: "#ffffff",
      }}
    >
      {/* Accessible loading notification */}

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        style={STYLES.content}
      >
        {/* Loading spinner */}

        <LoadingSpinner
          color={color}
          size={configuration.spinner}
        />

        {/* Loading message */}

        <p
          style={{
            ...STYLES.title,
            fontSize:
              `${configuration.title}px`,
          }}
        >
          {normalizedMessage}
        </p>

        {/* Optional description */}

        {normalizedDescription && (
          <p
            style={{
              ...STYLES.description,
              fontSize:
                `${configuration.description}px`,
            }}
          >
            {normalizedDescription}
          </p>
        )}
      </div>

      {/* Optional determinate progress */}

      {normalizedProgress !== null && (
        <LoadingProgress
          progress={normalizedProgress}
          color={color}
        />
      )}

      {/* Statistics skeleton */}

      {selectedMode === "cards" && (
        <CardsSkeleton count={cardCount} />
      )}

      {/* Table skeleton */}

      {selectedMode === "table" && (
        <TableSkeleton
          rows={rowCount}
          columns={columnCount}
        />
      )}
    </div>
  );
}