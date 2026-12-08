import { useId, useRef } from "react";

// =====================================================
// PLANS ARCHIVE
// REUSABLE SEARCH INPUT COMPONENT
// =====================================================

const NUMBER_FORMATTER = new Intl.NumberFormat(
  "es-CO"
);

// =====================================================
// SEARCH COMPONENT STYLES
// =====================================================

const STYLES = {
  container: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    width: "100%",
    minWidth: 0,
  },

  label: {
    color: "#334155",
    fontSize: "13px",
    fontWeight: 600,
    lineHeight: 1.5,
  },

  inputContainer: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    width: "100%",
    minWidth: 0,
  },

  searchIcon: {
    position: "absolute",
    left: "14px",
    top: "50%",
    transform: "translateY(-50%)",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#64748b",
    pointerEvents: "none",
    zIndex: 1,
  },

  input: {
    width: "100%",
    minWidth: 0,
    minHeight: "46px",
    padding: "12px 46px 12px 44px",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    backgroundColor: "#ffffff",
    color: "#172b4d",
    fontSize: "16px",
    lineHeight: 1.5,
    boxSizing: "border-box",
    transition:
      "border-color 150ms ease, background-color 150ms ease",
  },

  clearButton: {
    position: "absolute",
    top: "50%",
    right: "8px",
    transform: "translateY(-50%)",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "32px",
    height: "32px",
    minWidth: "32px",
    minHeight: "32px",
    padding: 0,
    margin: 0,
    border: "none",
    borderRadius: "8px",
    backgroundColor: "#f1f5f9",
    color: "#475569",
    cursor: "pointer",
  },

  footer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "8px",
    minWidth: 0,
  },

  helperText: {
    margin: 0,
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.5,
  },

  resultCount: {
    margin: 0,
    fontSize: "12px",
    fontWeight: 600,
    lineHeight: 1.5,
  },
};

// =====================================================
// SEARCH ICON
// =====================================================

function SearchIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="11"
        cy="11"
        r="7"
      />

      <path d="m20 20-4-4" />
    </svg>
  );
}

// =====================================================
// CLEAR SEARCH ICON
// =====================================================

function ClearIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m6 6 12 12" />

      <path d="M18 6 6 18" />
    </svg>
  );
}

// =====================================================
// SEARCH VALUE HELPERS
// =====================================================

function normalizeSearchValue(value) {
  if (typeof value === "string") {
    return value;
  }

  if (
    typeof value === "number" &&
    Number.isFinite(value)
  ) {
    return String(value);
  }

  return "";
}

function normalizeResultCount(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const count = Number(value);

  if (
    !Number.isSafeInteger(count) ||
    count < 0
  ) {
    return null;
  }

  return count;
}

function getResultMessage(
  resultCount,
  totalCount
) {
  if (resultCount === null) {
    return "";
  }

  if (resultCount === 0) {
    return "No se encontraron resultados";
  }

  if (
    totalCount !== null &&
    totalCount >= resultCount
  ) {
    return (
      `${NUMBER_FORMATTER.format(resultCount)} ` +
      `de ${NUMBER_FORMATTER.format(totalCount)} resultados`
    );
  }

  if (resultCount === 1) {
    return "1 resultado encontrado";
  }

  return (
    `${NUMBER_FORMATTER.format(resultCount)} ` +
    "resultados encontrados"
  );
}

// =====================================================
// SEARCH RESULTS INDICATOR
// =====================================================

function SearchResults({
  id,
  resultCount,
  totalCount,
}) {
  const message = getResultMessage(
    resultCount,
    totalCount
  );

  if (!message) {
    return null;
  }

  return (
    <p
      id={id}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      style={{
        ...STYLES.resultCount,

        color:
          resultCount === 0
            ? "#b45309"
            : "#15803d",
      }}
    >
      {message}
    </p>
  );
}

// =====================================================
// MAIN SEARCH INPUT COMPONENT
// =====================================================

export default function SearchInput({
  id,
  name = "search",
  value = "",
  onChange,
  placeholder = "Buscar...",
  label,
  ariaLabel,
  helperText,
  resultCount,
  totalCount,
  disabled = false,
  clearable = true,
  maxLength,
  className = "",
}) {
  // ===================================================
  // COMPONENT REFERENCES AND IDENTIFIERS
  // ===================================================

  const generatedId = useId();

  const inputRef = useRef(null);

  const inputId = id || generatedId;

  const helperId = `${inputId}-helper`;

  const resultsId = `${inputId}-results`;

  // ===================================================
  // NORMALIZED COMPONENT VALUES
  // ===================================================

  const searchValue =
    normalizeSearchValue(value);

  const normalizedResultCount =
    normalizeResultCount(resultCount);

  const normalizedTotalCount =
    normalizeResultCount(totalCount);

  const hasValue =
    searchValue.length > 0;

  const hasResults =
    normalizedResultCount !== null;

  const hasHelperText =
    typeof helperText === "string" &&
    helperText.trim().length > 0;

  const hasLabel =
    typeof label === "string" &&
    label.trim().length > 0;

  const isDisabled =
    disabled ||
    typeof onChange !== "function";

  const showClearButton =
    clearable &&
    hasValue &&
    !isDisabled;

  const describedBy = [
    hasHelperText
      ? helperId
      : null,

    hasResults
      ? resultsId
      : null,
  ]
    .filter(Boolean)
    .join(" ");

  // ===================================================
  // SEARCH CHANGE HANDLER
  // ===================================================

  function handleChange(event) {
    if (isDisabled) {
      return;
    }

    onChange(event.target.value);
  }

  // ===================================================
  // CLEAR SEARCH HANDLER
  // ===================================================

  function handleClear() {
    if (
      isDisabled ||
      !clearable
    ) {
      return;
    }

    onChange("");

    inputRef.current?.focus();
  }

  // ===================================================
  // KEYBOARD ACCESSIBILITY
  // ===================================================

  function handleKeyDown(event) {
    if (
      event.key === "Escape" &&
      hasValue &&
      clearable &&
      !isDisabled
    ) {
      event.preventDefault();

      handleClear();
    }
  }

  // ===================================================
  // SEARCH INPUT INTERFACE
  // ===================================================

  return (
    <div
      className="pa-search-field"
      style={STYLES.container}
    >
      {/* Optional search label */}

      {hasLabel && (
        <label
          htmlFor={inputId}
          style={STYLES.label}
        >
          {label}
        </label>
      )}

      {/* Search input container */}

      <div
        className="pa-search-field__control"
        style={STYLES.inputContainer}
      >
        {/* Search icon */}

        <span
          style={STYLES.searchIcon}
          aria-hidden="true"
        >
          <SearchIcon />
        </span>

        {/* Controlled search input */}

        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="text"
          role="searchbox"
          inputMode="search"
          enterKeyHint="search"
          value={searchValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={
            hasLabel
              ? undefined
              : ariaLabel ||
                placeholder ||
                "Buscar registros"
          }
          aria-describedby={
            describedBy || undefined
          }
          disabled={isDisabled}
          maxLength={maxLength}
          autoComplete="off"
          spellCheck={false}
          className={[
            "pa-search-input",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          style={{
            ...STYLES.input,

            paddingRight:
              showClearButton
                ? "46px"
                : "14px",

            backgroundColor:
              isDisabled
                ? "#f1f5f9"
                : "#ffffff",

            cursor:
              isDisabled
                ? "not-allowed"
                : "text",
          }}
        />

        {/* Clear search action */}

        {showClearButton && (
          <button
            type="button"
            className="pa-search-field__clear"
            aria-label="Limpiar búsqueda"
            title="Limpiar búsqueda"
            onClick={handleClear}
            style={STYLES.clearButton}
          >
            <ClearIcon />
          </button>
        )}
      </div>

      {/* Search helper and result information */}

      {(hasHelperText || hasResults) && (
        <div
          className="pa-search-field__footer"
          style={STYLES.footer}
        >
          {hasHelperText && (
            <p
              id={helperId}
              style={STYLES.helperText}
            >
              {helperText}
            </p>
          )}

          {hasResults && (
            <SearchResults
              id={resultsId}
              resultCount={
                normalizedResultCount
              }
              totalCount={
                normalizedTotalCount
              }
            />
          )}
        </div>
      )}
    </div>
  );
}