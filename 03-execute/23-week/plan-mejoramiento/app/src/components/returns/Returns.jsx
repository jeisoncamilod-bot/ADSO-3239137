
import { useEffect, useRef, useState } from "react";

import { apiRequest } from "../../services/auth";

import {
  getTimestamp,
  getDateKey,
  formatDateTime,
  isValidDateRange,
  isWithinDateRange,
  isOverdue as isDeadlineOverdue,
  getDelayDays as calculateDelayDays,
  getReturnCompliance,
} from "../../utils/dates";

import SearchInput from "../search/SearchInput";
import StatCard from "../ui/StatCard";
import ErrorMessage from "../ui/ErrorMessage";

// =====================================================
// PLANS ARCHIVE
// RETURN MANAGEMENT MODULE
// =====================================================

const PAGE_SIZE = 10;
const REFRESH_INTERVAL = 30000;

const DEFAULT_FILTERS = {
  search: "",
  status: "all",
  dateFrom: "",
  dateTo: "",
};

const NUMBER_FORMATTER = new Intl.NumberFormat("es-CO");

const STATUS_CONFIG = {
  pending: {
    label: "Pendiente",
    color: "#0369a1",
    background: "#e0f2fe",
  },
  overdue: {
    label: "Vencido",
    color: "#b91c1c",
    background: "#fee2e2",
  },
  on_time: {
    label: "Devuelto a tiempo",
    color: "#15803d",
    background: "#dcfce7",
  },
  late: {
    label: "Devuelto fuera de plazo",
    color: "#b45309",
    background: "#fef3c7",
  },
  unknown: {
    label: "Devolución sin fecha verificable",
    color: "#475569",
    background: "#f1f5f9",
  },
  unknown_due: {
    label: "Vencimiento no verificable",
    color: "#475569",
    background: "#f1f5f9",
  },
};

const PENDING_STATUS_OPTIONS = [
  { value: "all", label: "Todos los estados" },
  { value: "pending", label: "Pendientes sin vencer" },
  { value: "overdue", label: "Vencidos" },
  { value: "unknown_due", label: "Sin vencimiento verificable" },
];

const HISTORY_STATUS_OPTIONS = [
  { value: "all", label: "Todos los estados" },
  { value: "on_time", label: "Devueltos a tiempo" },
  { value: "late", label: "Devueltos fuera de plazo" },
  { value: "unknown", label: "Sin fecha verificable" },
];

const STYLES = {
  section: {
    marginBottom: "24px",
  },
  muted: {
    color: "#64748b",
    fontSize: "13px",
  },
  flex: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "16px",
  },
  filters: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    padding: "18px",
    marginBottom: "20px",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    backgroundColor: "#f8fafc",
  },
  note: {
    padding: "16px",
    borderRadius: "10px",
    border: "1px solid #99f6e4",
    backgroundColor: "#f0fdfa",
    color: "#115e59",
    fontSize: "13px",
    lineHeight: 1.7,
  },
  scrollTarget: {
    scrollMarginTop: "120px",
  },
};

// =====================================================
// GENERAL DATA HELPERS
// =====================================================

function getRecords(value) {
  return Array.isArray(value)
    ? value.filter(
        (record) => record && typeof record === "object"
      )
    : [];
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatNumber(value) {
  return NUMBER_FORMATTER.format(value);
}

function formatDate(value) {
  return formatDateTime(value, "—");
}

function hasActiveFilters(filters) {
  return (
    filters.search !== "" ||
    filters.status !== "all" ||
    filters.dateFrom !== "" ||
    filters.dateTo !== ""
  );
}

function getValidLoanId(value) {
  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0
    ? id
    : null;
}

function scrollToSection(reference) {
  window.requestAnimationFrame(() => {
    reference.current?.scrollIntoView({
      behavior: "auto",
      block: "start",
    });
  });
}

// =====================================================
// RETURN BUSINESS HELPERS
// =====================================================

function isReturned(loan) {
  return Boolean(
    loan?.loan_return ||
    loan?.loanReturn ||
    loan?.returned_at ||
    loan?.return
  );
}

function getReturnDate(loan) {
  return (
    loan?.loan_return?.returned_at ||
    loan?.loanReturn?.returned_at ||
    loan?.returned_at ||
    loan?.return?.returned_at ||
    null
  );
}

function isOverdue(loan, currentTime) {
  return (
    !isReturned(loan) &&
    isDeadlineOverdue(loan?.due_at, currentTime)
  );
}

function getReturnStatus(loan, currentTime) {
  if (!isReturned(loan)) {
    if (getTimestamp(loan.due_at) === null) {
      return "unknown_due";
    }

    return isOverdue(loan, currentTime)
      ? "overdue"
      : "pending";
  }

  return getReturnCompliance(
    loan.due_at,
    getReturnDate(loan)
  );
}

function getPlanCode(loan) {
  return (
    loan.plan_code_snapshot ||
    loan.plan?.code ||
    "—"
  );
}

function getPlanTitle(loan) {
  return (
    loan.plan_title_snapshot ||
    loan.plan?.title ||
    "Sin nombre"
  );
}

function getCategoryName(loan) {
  return (
    loan.category_name_snapshot ||
    loan.plan?.category?.name ||
    "Sin categoría"
  );
}

function getEngineer(loan, engineers) {
  const registeredEngineer = engineers.find(
    (engineer) =>
      String(engineer.id) === String(loan.engineer_id)
  );

  return {
    ...registeredEngineer,
    ...loan.engineer,
    full_name:
      loan.engineer?.full_name ||
      registeredEngineer?.full_name ||
      "",
    employee_code:
      loan.engineer?.employee_code ||
      registeredEngineer?.employee_code ||
      "",
  };
}

function getEngineerName(loan, engineers) {
  return (
    getEngineer(loan, engineers).full_name ||
    "No identificado"
  );
}

function getDelayDays(loan, currentTime) {
  const referenceTime = isReturned(loan)
    ? getReturnDate(loan)
    : currentTime;

  return calculateDelayDays(
    loan.due_at,
    referenceTime
  );
}

function requiresSynchronization(error) {
  const status = Number(error?.status);

  return (
    !Number.isFinite(status) ||
    status <= 0 ||
    status === 404 ||
    status === 408 ||
    status === 409 ||
    status >= 500
  );
}

// =====================================================
// RETURN STATISTICS
// =====================================================

function calculateStatistics(loans, currentTime) {
  const statistics = {
    pending: 0,
    overdue: 0,
    unknownDue: 0,
    returned: 0,
    today: 0,
    onTime: 0,
    late: 0,
    unknown: 0,
  };

  const today = getDateKey(currentTime);

  loans.forEach((loan) => {
    const status = getReturnStatus(
      loan,
      currentTime
    );

    if (!isReturned(loan)) {
      statistics.pending += 1;

      if (status === "overdue") {
        statistics.overdue += 1;
      }

      if (status === "unknown_due") {
        statistics.unknownDue += 1;
      }

      return;
    }

    statistics.returned += 1;

    const returnDateKey = getDateKey(
      getReturnDate(loan)
    );

    if (today && returnDateKey === today) {
      statistics.today += 1;
    }

    if (status === "on_time") {
      statistics.onTime += 1;
    } else if (status === "late") {
      statistics.late += 1;
    } else {
      statistics.unknown += 1;
    }
  });

  const verifiedReturns =
    statistics.onTime + statistics.late;

  const compliance =
    verifiedReturns > 0
      ? Math.round(
          (statistics.onTime / verifiedReturns) * 100
        )
      : null;

  return {
    ...statistics,
    verifiedReturns,
    compliance,
  };
}

// =====================================================
// COLLECTION FILTERS
// =====================================================

function filterReturns(
  loans,
  engineers,
  filters,
  view,
  currentTime
) {
  if (
    !isValidDateRange(
      filters.dateFrom,
      filters.dateTo
    )
  ) {
    return [];
  }

  const search = normalizeText(filters.search);

  const hasDateFilter = Boolean(
    filters.dateFrom || filters.dateTo
  );

  return loans
    .filter((loan) => {
      const engineer = getEngineer(
        loan,
        engineers
      );

      const searchableText = normalizeText(
        [
          loan.id,
          `#${loan.id}`,
          getPlanCode(loan),
          getPlanTitle(loan),
          getCategoryName(loan),
          engineer.full_name,
          engineer.employee_code,
        ]
          .filter(Boolean)
          .join(" ")
      );

      const matchesSearch =
        searchableText.includes(search);

      const status = getReturnStatus(
        loan,
        currentTime
      );

      const matchesStatus =
        filters.status === "all" ||
        filters.status === status;

      const referenceDate =
        view === "pending"
          ? loan.due_at
          : getReturnDate(loan);

      const matchesDate =
        !hasDateFilter ||
        isWithinDateRange(
          referenceDate,
          filters.dateFrom,
          filters.dateTo
        );

      return (
        matchesSearch &&
        matchesStatus &&
        matchesDate
      );
    })
    .sort((first, second) => {
      if (view === "pending") {
        const firstDue =
          getTimestamp(first.due_at) ??
          Number.MAX_SAFE_INTEGER;

        const secondDue =
          getTimestamp(second.due_at) ??
          Number.MAX_SAFE_INTEGER;

        return (
          firstDue - secondDue ||
          Number(first.id) - Number(second.id)
        );
      }

      const firstReturn =
        getTimestamp(getReturnDate(first)) ??
        Number.MIN_SAFE_INTEGER;

      const secondReturn =
        getTimestamp(getReturnDate(second)) ??
        Number.MIN_SAFE_INTEGER;

      return (
        secondReturn - firstReturn ||
        Number(second.id) - Number(first.id)
      );
    });
}

// =====================================================
// REUSABLE SECTION HEADER
// =====================================================

function SectionHeader({
  title,
  description,
  actions,
}) {
  return (
    <div className="pa-catalog__heading">
      <div>
        <h2>{title}</h2>

        {description && <p>{description}</p>}
      </div>

      {actions && (
        <div className="pa-form-actions">
          {actions}
        </div>
      )}
    </div>
  );
}

// =====================================================
// RETURN STATUS INDICATOR
// =====================================================

function ReturnStatus({ status }) {
  const configuration =
    STATUS_CONFIG[status] ||
    STATUS_CONFIG.unknown;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
        padding: "6px 11px",
        borderRadius: "20px",
        color: configuration.color,
        backgroundColor: configuration.background,
        fontSize: "12px",
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: "7px",
          height: "7px",
          flexShrink: 0,
          borderRadius: "50%",
          backgroundColor: configuration.color,
        }}
      />

      {configuration.label}
    </span>
  );
}

// =====================================================
// RETURN SUMMARY
// =====================================================

function ReturnSummary({ statistics }) {
  const indicators = [
    {
      title: "Pendientes de devolución",
      value: statistics.pending,
      description: "Préstamos todavía abiertos",
      icon: "⇄",
      variant: "warning",
    },
    {
      title: "Préstamos vencidos",
      value: statistics.overdue,
      description: "Requieren atención prioritaria",
      icon: "!",
      variant:
        statistics.overdue > 0
          ? "danger"
          : "success",
    },
    {
      title: "Total de devoluciones",
      value: statistics.returned,
      description: "Entregas registradas",
      icon: "✓",
      variant: "success",
    },
    {
      title: "Devoluciones de hoy",
      value: statistics.today,
      description: "Movimientos de la jornada",
      icon: "▦",
      variant: "info",
    },
    {
      title: "Devueltos a tiempo",
      value: statistics.onTime,
      description: "Entregas dentro del plazo",
      icon: "✓",
      variant: "success",
    },
    {
      title: "Devueltos fuera de plazo",
      value: statistics.late,
      description: "Entregas con retraso",
      icon: "◷",
      variant: "warning",
    },
  ];

  if (statistics.unknown > 0) {
    indicators.push({
      title: "Devoluciones sin verificar",
      value: statistics.unknown,
      description: "Puntualidad no determinada",
      icon: "?",
      variant: "neutral",
    });
  }

  if (statistics.unknownDue > 0) {
    indicators.push({
      title: "Vencimientos sin verificar",
      value: statistics.unknownDue,
      description: "Préstamos pendientes de revisión",
      icon: "?",
      variant: "neutral",
    });
  }

  return (
    <section
      className="pa-stats-grid"
      aria-label="Estadísticas de devoluciones"
      style={STYLES.section}
    >
      {indicators.map((indicator) => (
        <StatCard
          key={indicator.title}
          {...indicator}
        />
      ))}
    </section>
  );
}

// =====================================================
// RETURN COMPLIANCE
// =====================================================

function ReturnCompliance({ statistics }) {
  const percentage = statistics.compliance;

  const color =
    percentage === null
      ? "#64748b"
      : percentage >= 80
        ? "#15803d"
        : percentage >= 40
          ? "#b45309"
          : "#b91c1c";

  return (
    <section
      className="pa-panel"
      style={{
        ...STYLES.section,
        borderLeft: `4px solid ${color}`,
      }}
    >
      <SectionHeader
        title="Cumplimiento de devoluciones"
        description="Porcentaje de entregas realizadas dentro del plazo establecido."
      />

      <div style={STYLES.flex}>
        <div>
          <strong
            style={{
              display: "block",
              color,
              fontSize: "36px",
              lineHeight: 1.2,
            }}
          >
            {percentage === null
              ? "—"
              : `${percentage}%`}
          </strong>

          <small style={STYLES.muted}>
            {formatNumber(statistics.onTime)} de{" "}
            {formatNumber(statistics.verifiedReturns)}{" "}
            devoluciones verificables a tiempo
          </small>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "24px",
          }}
        >
          <div>
            <small>A tiempo</small>

            <strong
              style={{
                display: "block",
                color: "#15803d",
                fontSize: "22px",
              }}
            >
              {formatNumber(statistics.onTime)}
            </strong>
          </div>

          <div>
            <small>Fuera de plazo</small>

            <strong
              style={{
                display: "block",
                color: "#b45309",
                fontSize: "22px",
              }}
            >
              {formatNumber(statistics.late)}
            </strong>
          </div>
        </div>
      </div>

      {percentage !== null ? (
        <progress
          value={percentage}
          max={100}
          aria-label="Porcentaje de devoluciones a tiempo"
          style={{
            display: "block",
            width: "100%",
            height: "12px",
            marginTop: "18px",
            accentColor: color,
          }}
        />
      ) : (
        <p style={STYLES.muted}>
          No existen devoluciones verificables
          para calcular el cumplimiento.
        </p>
      )}

      {statistics.unknown > 0 && (
        <p style={STYLES.muted}>
          Se excluyeron {statistics.unknown} devoluciones
          sin fechas verificables del cálculo porcentual.
        </p>
      )}
    </section>
  );
}

// =====================================================
// OPERATIONAL ALERT
// =====================================================

function OperationalAlert({
  statistics,
  onViewOverdue,
  disabled,
}) {
  const hasOverdue = statistics.overdue > 0;
  const hasUnknown = statistics.unknownDue > 0;

  const color = hasOverdue
    ? "#b91c1c"
    : hasUnknown
      ? "#92400e"
      : "#15803d";

  const background = hasOverdue
    ? "#fef2f2"
    : hasUnknown
      ? "#fffbeb"
      : "#f0fdf4";

  return (
    <section
      style={{
        ...STYLES.flex,
        ...STYLES.section,
        padding: "18px",
        borderRadius: "12px",
        border: `1px solid ${color}33`,
        borderLeft: `4px solid ${color}`,
        backgroundColor: background,
        color,
      }}
    >
      <div style={{ flex: "1 1 240px" }}>
        <strong>
          {hasOverdue
            ? "Atención: devoluciones vencidas"
            : hasUnknown
              ? "Vencimientos pendientes de revisión"
              : "Control de vencimientos al día"}
        </strong>

        <p
          style={{
            margin: "6px 0 0",
            fontSize: "13px",
            lineHeight: 1.6,
          }}
        >
          {hasOverdue
            ? `Existen ${statistics.overdue} préstamos que superaron su fecha límite.`
            : hasUnknown
              ? "Existen préstamos sin una fecha límite verificable."
              : "No se encontraron préstamos vencidos en los registros cargados."}
        </p>

        {hasOverdue && hasUnknown && (
          <p style={{ fontSize: "13px" }}>
            También existen {statistics.unknownDue} préstamos
            con vencimientos sin verificar.
          </p>
        )}
      </div>

      {hasOverdue && (
        <button
          type="button"
          className="pa-secondary-button"
          onClick={onViewOverdue}
          disabled={disabled}
          style={{
            color: "#b91c1c",
            borderColor: "#fecaca",
          }}
        >
          Ver préstamos vencidos
        </button>
      )}
    </section>
  );
}

// =====================================================
// RETURN VIEW NAVIGATION
// =====================================================

function ReturnNavigation({
  view,
  statistics,
  disabled,
  onChange,
}) {
  const views = [
    {
      id: "pending",
      label: "Pendientes",
      count: statistics.pending,
    },
    {
      id: "history",
      label: "Historial",
      count: statistics.returned,
    },
  ];

  return (
    <div
      className="pa-form-actions"
      role="group"
      aria-label="Vistas de devoluciones"
      style={{
        ...STYLES.section,
        flexWrap: "wrap",
      }}
    >
      {views.map((item) => (
        <button
          key={item.id}
          type="button"
          className={
            view === item.id
              ? "pa-primary-button"
              : "pa-secondary-button"
          }
          aria-pressed={view === item.id}
          disabled={disabled}
          onClick={() => onChange(item.id)}
        >
          {item.label} ({formatNumber(item.count)})
        </button>
      ))}
    </div>
  );
}

// =====================================================
// RETURN CONFIRMATION
// =====================================================

function ReturnConfirmation({
  loan,
  engineers,
  currentTime,
  busy,
  refreshRequired,
  onSubmit,
  onCancel,
}) {
  const status = getReturnStatus(
    loan,
    currentTime
  );

  const delayDays = getDelayDays(
    loan,
    currentTime
  );

  return (
    <section
      id="return-confirmation"
      className="pa-panel pa-create-panel"
      aria-busy={busy}
      style={{
        ...STYLES.section,
        borderLeft: "4px solid #0f766e",
      }}
    >
      <div className="pa-form-heading">
        <h2>Confirmar devolución</h2>

        <p>
          Verifica la información del préstamo
          antes de registrar la entrega.
        </p>
      </div>

      <form
        className="pa-create-form"
        onSubmit={onSubmit}
      >
        <div className="pa-panel">
          <h3>Información del plano</h3>

          <p>
            <strong>Préstamo:</strong> #{loan.id}
          </p>

          <p>
            <strong>Código:</strong>{" "}
            {getPlanCode(loan)}
          </p>

          <p>
            <strong>Nombre:</strong>{" "}
            {getPlanTitle(loan)}
          </p>

          <p>
            <strong>Categoría:</strong>{" "}
            {getCategoryName(loan)}
          </p>
        </div>

        <div className="pa-panel">
          <h3>Información del préstamo</h3>

          <p>
            <strong>Ingeniero:</strong>{" "}
            {getEngineerName(loan, engineers)}
          </p>

          <p>
            <strong>Fecha de préstamo:</strong>{" "}
            {formatDate(loan.loaned_at)}
          </p>

          <p>
            <strong>Fecha límite:</strong>{" "}
            {formatDate(loan.due_at)}
          </p>

          <p>
            <strong>Estado:</strong>{" "}
            <ReturnStatus status={status} />
          </p>
        </div>

        {status === "overdue" && (
          <div className="pa-create-full">
            <ErrorMessage
              variant="warning"
              title="Este préstamo está vencido"
              message={
                delayDays === null
                  ? "La entrega quedará registrada fuera del plazo establecido."
                  : `Retraso estimado: ${delayDays} ${delayDays === 1 ? "día" : "días"}. La entrega quedará registrada fuera del plazo establecido.`
              }
            />
          </div>
        )}

        {status === "unknown_due" && (
          <div className="pa-create-full">
            <ErrorMessage
              variant="warning"
              title="Vencimiento no verificable"
              message="No es posible verificar la puntualidad de esta entrega. Puedes registrar la devolución si el servidor la autoriza."
            />
          </div>
        )}

        <div
          className="pa-create-full"
          role="note"
          style={STYLES.note}
        >
          <strong>
            Actualización del inventario
          </strong>

          <p style={{ marginBottom: 0 }}>
            Al confirmar la devolución, el servidor
            registrará la entrega, actualizará las
            existencias disponibles y conservará
            el historial del préstamo.
          </p>
        </div>

        <div className="pa-form-actions pa-create-full">
          <button
            type="button"
            className="pa-secondary-button"
            onClick={onCancel}
            disabled={busy}
          >
            Cancelar
          </button>

          <button
            type="submit"
            className="pa-primary-button"
            disabled={busy || refreshRequired}
            style={{
              backgroundColor: "#0f766e",
              borderColor: "#0f766e",
            }}
          >
            {busy
              ? "Registrando devolución..."
              : "Confirmar devolución"}
          </button>
        </div>
      </form>
    </section>
  );
}

// =====================================================
// SEARCH AND DATE FILTERS
// =====================================================

function ReturnFilters({
  view,
  filters,
  resultCount,
  totalCount,
  invalidDateRange,
  onChange,
  onClear,
}) {
  const statusOptions =
    view === "pending"
      ? PENDING_STATUS_OPTIONS
      : HISTORY_STATUS_OPTIONS;

  const dateLabel =
    view === "pending"
      ? "Vencimiento"
      : "Devolución";

  return (
    <section
      aria-label="Filtros de devoluciones"
      style={STYLES.filters}
    >
      <div>
        <h3
          style={{
            margin: "0 0 6px",
            fontSize: "16px",
            color: "#172b4d",
          }}
        >
          Búsqueda y filtros
        </h3>

        <p
          style={{
            ...STYLES.muted,
            margin: 0,
          }}
        >
          Localiza préstamos y devoluciones
          mediante diferentes criterios.
        </p>
      </div>

      <SearchInput
        name="return-search"
        label="Buscar devoluciones"
        value={filters.search}
        onChange={(value) =>
          onChange("search", value)
        }
        placeholder="Buscar préstamo, plano o ingeniero..."
        helperText="Busca por ID, código, nombre o categoría."
        resultCount={resultCount}
        totalCount={totalCount}
      />

      <div
        className="pa-catalog__filters"
        style={{
          margin: 0,
          alignItems: "end",
        }}
      >
        <label>
          Estado

          <select
            value={filters.status}
            onChange={(event) =>
              onChange(
                "status",
                event.target.value
              )
            }
          >
            {statusOptions.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={onClear}
          disabled={!hasActiveFilters(filters)}
          style={{ minHeight: "42px" }}
        >
          Limpiar filtros
        </button>
      </div>

      <div className="pa-create-form">
        <label>
          {dateLabel} desde

          <input
            type="date"
            value={filters.dateFrom}
            max={filters.dateTo || undefined}
            aria-invalid={invalidDateRange}
            onChange={(event) =>
              onChange(
                "dateFrom",
                event.target.value
              )
            }
          />
        </label>

        <label>
          {dateLabel} hasta

          <input
            type="date"
            value={filters.dateTo}
            min={filters.dateFrom || undefined}
            aria-invalid={invalidDateRange}
            onChange={(event) =>
              onChange(
                "dateTo",
                event.target.value
              )
            }
          />
        </label>
      </div>

      {invalidDateRange && (
        <ErrorMessage
          variant="warning"
          title="Rango de fechas no válido"
          message="Verifica las fechas seleccionadas. La fecha inicial no puede ser posterior a la fecha final."
        />
      )}

      <small style={STYLES.muted}>
        Las fechas se interpretan en la zona
        horaria de Colombia.
      </small>
    </section>
  );
}

// =====================================================
// EMPTY RETURNS STATE
// =====================================================

function EmptyReturns({
  view,
  totalCount,
  activeFilters,
  invalidDateRange,
  onClear,
}) {
  const title = invalidDateRange
    ? "Rango de fechas no válido"
    : totalCount === 0
      ? view === "pending"
        ? "No hay devoluciones pendientes"
        : "No hay devoluciones registradas"
      : "No se encontraron resultados";

  const description = invalidDateRange
    ? "Corrige las fechas seleccionadas."
    : totalCount === 0
      ? view === "pending"
        ? "No existen préstamos abiertos en los registros cargados."
        : "Las entregas registradas aparecerán en este historial."
      : "Modifica los filtros o realiza otra búsqueda.";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "12px",
        padding: "36px 20px",
        textAlign: "center",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "58px",
          height: "58px",
          borderRadius: "14px",
          backgroundColor: "#f1f5f9",
          color: "#64748b",
          fontSize: "28px",
        }}
      >
        ↶
      </span>

      <strong>{title}</strong>

      <p style={{ ...STYLES.muted, margin: 0 }}>
        {description}
      </p>

      {activeFilters && (
        <button
          type="button"
          className="pa-secondary-button"
          onClick={onClear}
        >
          Restablecer filtros
        </button>
      )}
    </div>
  );
}

// =====================================================
// RETURN HISTORY TABLE
// =====================================================

function ReturnsTable({
  loans,
  engineers,
  view,
  currentTime,
  totalCount,
  canManage,
  disabled,
  returningId,
  activeFilters,
  invalidDateRange,
  onReturn,
  onClear,
}) {
  const showHistory = view === "history";

  const showActions =
    view === "pending" && canManage;

  const columnCount =
    6 +
    (showHistory ? 1 : 0) +
    (showActions ? 1 : 0);

  return (
    <div className="pa-catalog__table-wrap">
      <table
        className="pa-catalog__table"
        aria-label={
          showHistory
            ? "Historial de devoluciones"
            : "Préstamos pendientes de devolución"
        }
      >
        <thead>
          <tr>
            <th scope="col">Préstamo</th>
            <th scope="col">Plano</th>
            <th scope="col">Ingeniero</th>
            <th scope="col">Fecha límite</th>

            {showHistory && (
              <th scope="col">
                Fecha de devolución
              </th>
            )}

            <th scope="col">Días de retraso</th>
            <th scope="col">Estado</th>

            {showActions && (
              <th scope="col">Acciones</th>
            )}
          </tr>
        </thead>

        <tbody>
          {loans.map((loan) => {
            const status = getReturnStatus(
              loan,
              currentTime
            );

            const delayDays = getDelayDays(
              loan,
              currentTime
            );

            const processing =
              returningId !== null &&
              String(returningId) ===
                String(loan.id);

            const validId =
              getValidLoanId(loan.id) !== null;

            return (
              <tr key={loan.id}>
                <td>
                  <strong style={{ color: "#1d4ed8" }}>
                    #{loan.id}
                  </strong>
                </td>

                <td>
                  <strong>{getPlanCode(loan)}</strong>

                  <small
                    style={{
                      display: "block",
                      marginTop: "5px",
                      color: "#64748b",
                    }}
                  >
                    {getPlanTitle(loan)}
                  </small>

                  <small
                    style={{
                      display: "block",
                      marginTop: "4px",
                      color: "#64748b",
                    }}
                  >
                    {getCategoryName(loan)}
                  </small>
                </td>

                <td>
                  {getEngineerName(
                    loan,
                    engineers
                  )}
                </td>

                <td>
                  <span
                    style={{
                      color:
                        status === "overdue"
                          ? "#b91c1c"
                          : "inherit",
                      fontWeight:
                        status === "overdue"
                          ? 600
                          : 400,
                    }}
                  >
                    {formatDate(loan.due_at)}
                  </span>
                </td>

                {showHistory && (
                  <td>
                    {formatDate(
                      getReturnDate(loan)
                    )}
                  </td>
                )}

                <td>
                  <span
                    style={{
                      color:
                        delayDays === null
                          ? "#64748b"
                          : delayDays > 0
                            ? "#b91c1c"
                            : "#15803d",
                      fontWeight: 600,
                    }}
                  >
                    {delayDays === null
                      ? "—"
                      : delayDays === 0
                        ? "Sin retraso"
                        : `${delayDays} ${delayDays === 1 ? "día" : "días"}`}
                  </span>
                </td>

                <td>
                  <ReturnStatus status={status} />
                </td>

                {showActions && (
                  <td>
                    <button
                      type="button"
                      className="pa-secondary-button"
                      disabled={
                        disabled ||
                        !validId ||
                        processing
                      }
                      onClick={() => onReturn(loan)}
                      aria-label={`Registrar devolución del préstamo ${loan.id}`}
                      style={{
                        color: "#0f766e",
                        borderColor: "#99f6e4",
                      }}
                    >
                      {processing
                        ? "Procesando..."
                        : "Registrar devolución"}
                    </button>
                  </td>
                )}
              </tr>
            );
          })}

          {loans.length === 0 && (
            <tr>
              <td
                colSpan={columnCount}
                className="pa-catalog__empty"
              >
                <EmptyReturns
                  view={view}
                  totalCount={totalCount}
                  activeFilters={activeFilters}
                  invalidDateRange={invalidDateRange}
                  onClear={onClear}
                />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// =====================================================
// PAGINATION
// =====================================================

function ReturnPagination({
  currentPage,
  totalPages,
  totalRecords,
  startIndex,
  onPageChange,
}) {
  const firstRecord =
    totalRecords > 0
      ? startIndex + 1
      : 0;

  const lastRecord = Math.min(
    startIndex + PAGE_SIZE,
    totalRecords
  );

  return (
    <div
      className="pa-catalog__heading"
      style={{ marginTop: "20px" }}
    >
      <p style={STYLES.muted}>
        {totalRecords > 0
          ? `Mostrando ${formatNumber(firstRecord)}–${formatNumber(lastRecord)} de ${formatNumber(totalRecords)} registros`
          : "No hay resultados para mostrar"}
      </p>

      <nav
        className="pa-form-actions"
        aria-label="Paginación de devoluciones"
      >
        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(1)}
          aria-label="Primera página"
        >
          «
        </button>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage <= 1}
          onClick={() =>
            onPageChange(currentPage - 1)
          }
        >
          ← Anterior
        </button>

        <span
          aria-live="polite"
          style={{
            padding: "8px 12px",
            fontSize: "13px",
            fontWeight: 600,
            color: "#334155",
          }}
        >
          {currentPage} / {totalPages}
        </span>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage >= totalPages}
          onClick={() =>
            onPageChange(currentPage + 1)
          }
        >
          Siguiente →
        </button>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage >= totalPages}
          onClick={() =>
            onPageChange(totalPages)
          }
          aria-label="Última página"
        >
          »
        </button>
      </nav>
    </div>
  );
}

// =====================================================
// MAIN RETURNS COMPONENT
// =====================================================

export default function Returns({
  loans = [],
  engineers = [],
  canOperate = false,
  onRefresh,
}) {
  const loanRecords = getRecords(loans);
  const engineerRecords = getRecords(engineers);

  const canRefresh =
    typeof onRefresh === "function";

  const canManage =
    canOperate && canRefresh;

  // Navigation and filter state

  const [view, setView] = useState("pending");

  const [filters, setFilters] = useState({
    ...DEFAULT_FILTERS,
  });

  const [page, setPage] = useState(1);

  // Operation state

  const [selectedLoanId, setSelectedLoanId] =
    useState(null);

  const [returningId, setReturningId] =
    useState(null);

  const [refreshRequired, setRefreshRequired] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const operationRef = useRef(false);
  const confirmationRef = useRef(null);
  const collectionRef = useRef(null);

  // Current time management

  const [currentTime, setCurrentTime] =
    useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, REFRESH_INTERVAL);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const busy =
    returningId !== null || refreshing;

  // Selected loan

  const selectedLoan =
    selectedLoanId === null
      ? null
      : loanRecords.find(
          (loan) =>
            String(loan.id) ===
              String(selectedLoanId) &&
            !isReturned(loan)
        ) || null;

  // Return statistics

  const statistics = calculateStatistics(
    loanRecords,
    currentTime
  );

  const pendingLoans = loanRecords.filter(
    (loan) => !isReturned(loan)
  );

  const returnedLoans = loanRecords.filter(
    isReturned
  );

  const sourceLoans =
    view === "pending"
      ? pendingLoans
      : returnedLoans;

  const invalidDateRange = !isValidDateRange(
    filters.dateFrom,
    filters.dateTo
  );

  const activeFilters =
    hasActiveFilters(filters);

  const filteredLoans = filterReturns(
    sourceLoans,
    engineerRecords,
    filters,
    view,
    currentTime
  );

  // Pagination

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLoans.length / PAGE_SIZE)
  );

  const currentPage = Math.min(
    Math.max(page, 1),
    totalPages
  );

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visibleLoans = filteredLoans.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  // ===================================================
  // FILTER MANAGEMENT
  // ===================================================

  function handleFilterChange(field, value) {
    if (
      !Object.prototype.hasOwnProperty.call(
        DEFAULT_FILTERS,
        field
      )
    ) {
      return;
    }

    setFilters((current) => ({
      ...current,
      [field]: value,
    }));

    setPage(1);
  }

  function clearFilters() {
    setFilters({ ...DEFAULT_FILTERS });
    setPage(1);
  }

  function changeView(nextView) {
    if (
      busy ||
      operationRef.current ||
      !["pending", "history"].includes(nextView) ||
      nextView === view
    ) {
      return;
    }

    setView(nextView);
    setSelectedLoanId(null);
    setSuccess("");

    if (!refreshRequired) {
      setError("");
    }

    clearFilters();
  }

  function showOverdueLoans() {
    if (busy || operationRef.current) {
      return;
    }

    setView("pending");
    setSelectedLoanId(null);

    setFilters({
      ...DEFAULT_FILTERS,
      status: "overdue",
    });

    setPage(1);

    scrollToSection(collectionRef);
  }

  // ===================================================
  // RETURN CONFIRMATION MANAGEMENT
  // ===================================================

  function openReturnConfirmation(loan) {
    if (
      !canManage ||
      busy ||
      operationRef.current ||
      refreshRequired ||
      selectedLoanId !== null ||
      isReturned(loan)
    ) {
      return;
    }

    const loanId = getValidLoanId(loan.id);

    if (loanId === null) {
      setError(
        "El identificador del préstamo no es válido."
      );

      return;
    }

    setSelectedLoanId(loanId);
    setCurrentTime(Date.now());
    setError("");
    setSuccess("");

    scrollToSection(confirmationRef);
  }

  function closeReturnConfirmation() {
    if (busy || operationRef.current) {
      return;
    }

    setSelectedLoanId(null);

    if (!refreshRequired) {
      setError("");
    }
  }

  // ===================================================
  // APPLICATION DATA SYNCHRONIZATION
  // ===================================================

  async function reloadReturns() {
    if (!canRefresh) {
      setRefreshRequired(true);

      setError(
        "El servicio de actualización no está disponible."
      );

      return false;
    }

    setRefreshing(true);

    try {
      await onRefresh();

      setCurrentTime(Date.now());
      setRefreshRequired(false);
      setError("");

      return true;
    } catch {
      setRefreshRequired(true);

      setError(
        "No fue posible actualizar los préstamos y el inventario. Actualiza la información antes de continuar."
      );

      return false;
    } finally {
      setRefreshing(false);
    }
  }

  async function refreshReturns() {
    if (
      !canRefresh ||
      operationRef.current ||
      busy
    ) {
      return;
    }

    operationRef.current = true;

    setError("");
    setSuccess("");

    try {
      const updated = await reloadReturns();

      if (updated) {
        setSelectedLoanId(null);

        setSuccess(
          "Los registros de devoluciones y el inventario se actualizaron correctamente."
        );
      }
    } finally {
      operationRef.current = false;
    }
  }

  // ===================================================
  // REGISTER RETURN
  // ===================================================

  async function registerReturn(event) {
    event.preventDefault();

    if (
      !canManage ||
      busy ||
      operationRef.current ||
      refreshRequired ||
      selectedLoanId === null
    ) {
      return;
    }

    const currentLoan = loanRecords.find(
      (loan) =>
        String(loan.id) === String(selectedLoanId)
    );

    if (
      !currentLoan ||
      isReturned(currentLoan)
    ) {
      setSelectedLoanId(null);
      setRefreshRequired(true);

      setError(
        "El préstamo ya fue devuelto o no está disponible. Actualiza los registros."
      );

      return;
    }

    const loanId = getValidLoanId(currentLoan.id);

    if (loanId === null) {
      setError(
        "El identificador del préstamo no es válido."
      );

      return;
    }

    operationRef.current = true;

    setReturningId(loanId);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest(
        `/loans/${loanId}/returns`,
        {
          method: "POST",
          body: JSON.stringify({}),
        }
      );

      const returnedAt =
        result?.data?.returned_at;

      const returnDate =
        getTimestamp(returnedAt) !== null
          ? ` Fecha: ${formatDate(returnedAt)}.`
          : "";

      setSuccess(
        `Devolución del préstamo #${loanId} registrada correctamente.${returnDate}`
      );

      setSelectedLoanId(null);

      const updated = await reloadReturns();

      if (updated) {
        setView("history");
        clearFilters();
      } else {
        setError(
          "La devolución fue registrada, pero no se pudo actualizar el inventario. Actualiza los registros antes de realizar otra operación."
        );
      }
    } catch (err) {
      const message =
        err?.message ||
        "No fue posible registrar la devolución.";

      if (requiresSynchronization(err)) {
        setSelectedLoanId(null);
        setRefreshRequired(true);

        setError(
          `${message} Actualiza la información antes de volver a intentarlo.`
        );
      } else {
        setError(message);
      }
    } finally {
      setReturningId(null);
      operationRef.current = false;
    }
  }

  // ===================================================
  // RETURNS MODULE INTERFACE
  // ===================================================

  return (
    <section
      className="pa-catalog"
      aria-busy={busy}
    >
      <SectionHeader
        title="Gestión de devoluciones"
        description="Controla la entrega de planos, los vencimientos y el cumplimiento de las devoluciones."
        actions={
          canRefresh && (
            <button
              type="button"
              className="pa-secondary-button"
              onClick={refreshReturns}
              disabled={busy}
            >
              {refreshing
                ? "Actualizando..."
                : "↻ Actualizar información"}
            </button>
          )
        }
      />

      {/* System notifications */}

      {error && (
        <ErrorMessage
          title="No fue posible completar la operación"
          message={error}
          variant="error"
          loading={busy}
          onDismiss={
            refreshRequired
              ? undefined
              : () => setError("")
          }
        />
      )}

      {success && (
        <ErrorMessage
          title="Operación completada"
          message={success}
          variant="success"
          onDismiss={() => setSuccess("")}
        />
      )}

      {/* Synchronization warning */}

      {refreshRequired && (
        <ErrorMessage
          variant="warning"
          title="Información pendiente de actualización"
          message="Los registros podrían estar desactualizados. Las operaciones de devolución permanecerán bloqueadas hasta sincronizar la información."
          onRetry={
            canRefresh
              ? refreshReturns
              : undefined
          }
          retryLabel="Reintentar actualización"
          loading={busy}
        />
      )}

      {/* Permission information */}

      {!canManage && (
        <ErrorMessage
          variant="info"
          title="Modo de consulta"
          message={
            canOperate
              ? "El servicio de actualización no está disponible. No se pueden registrar devoluciones."
              : "No tienes permisos para registrar devoluciones."
          }
        />
      )}

      {/* Return statistics */}

      <ReturnSummary statistics={statistics} />

      {/* Operational alerts */}

      <OperationalAlert
        statistics={statistics}
        onViewOverdue={showOverdueLoans}
        disabled={busy}
      />

      {/* Return compliance */}

      <ReturnCompliance statistics={statistics} />

      {/* View navigation */}

      <ReturnNavigation
        view={view}
        statistics={statistics}
        disabled={busy}
        onChange={changeView}
      />

      {/* Return confirmation */}

      {selectedLoan && canManage && (
        <div
          ref={confirmationRef}
          style={STYLES.scrollTarget}
        >
          <ReturnConfirmation
            loan={selectedLoan}
            engineers={engineerRecords}
            currentTime={currentTime}
            busy={busy}
            refreshRequired={refreshRequired}
            onSubmit={registerReturn}
            onCancel={closeReturnConfirmation}
          />
        </div>
      )}

      {/* Unavailable selected loan */}

      {selectedLoanId !== null &&
        !selectedLoan &&
        !busy && (
          <section
            className="pa-panel"
            style={STYLES.section}
          >
            <ErrorMessage
              variant="warning"
              title="Préstamo no disponible"
              message="El préstamo seleccionado ya no está disponible para devolución."
            />

            <button
              type="button"
              className="pa-secondary-button"
              onClick={closeReturnConfirmation}
            >
              Cerrar selección
            </button>
          </section>
        )}

      {/* Returns collection */}

      <div
        ref={collectionRef}
        style={STYLES.scrollTarget}
      >
        <SectionHeader
          title={
            view === "pending"
              ? "Préstamos pendientes de devolución"
              : "Historial de devoluciones"
          }
          description={
            view === "pending"
              ? "Consulta los planos que todavía deben ser entregados."
              : "Consulta las entregas realizadas y su cumplimiento."
          }
        />

        <ReturnFilters
          view={view}
          filters={filters}
          resultCount={filteredLoans.length}
          totalCount={sourceLoans.length}
          invalidDateRange={invalidDateRange}
          onChange={handleFilterChange}
          onClear={clearFilters}
        />

        <ReturnsTable
          loans={visibleLoans}
          engineers={engineerRecords}
          view={view}
          currentTime={currentTime}
          totalCount={sourceLoans.length}
          canManage={canManage}
          disabled={
            busy ||
            refreshRequired ||
            selectedLoanId !== null
          }
          returningId={returningId}
          activeFilters={activeFilters}
          invalidDateRange={invalidDateRange}
          onReturn={openReturnConfirmation}
          onClear={clearFilters}
        />

        <ReturnPagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalRecords={filteredLoans.length}
          startIndex={startIndex}
          onPageChange={setPage}
        />
      </div>
    </section>
  );
}
