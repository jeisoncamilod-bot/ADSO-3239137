import { useEffect, useRef, useState } from "react";

import { apiRequest } from "../../services/auth";

import SearchInput from "../search/SearchInput";
import StatCard from "../ui/StatCard";
import ErrorMessage from "../ui/ErrorMessage";

import {
  getTimestamp,
  formatDateTime,
  isOverdue as isDeadlineOverdue,
} from "../../utils/dates";

// =====================================================
// PLANS ARCHIVE
// LOAN MANAGEMENT MODULE
// =====================================================

const PAGE_SIZE = 10;
const MAX_ACTIVE_LOANS = 3;
const REFRESH_INTERVAL = 30000;

const EMPTY_FORM = {
  plan_id: "",
  engineer_id: "",
};

const DEFAULT_FILTERS = {
  search: "",
  status: "all",
};

const NUMBER_FORMATTER = new Intl.NumberFormat("es-CO");

const STATUS_OPTIONS = [
  { value: "all", label: "Todos los estados" },
  { value: "pending", label: "Pendientes de devolución" },
  { value: "active", label: "Activos sin vencer" },
  { value: "overdue", label: "Vencidos" },
  { value: "returned", label: "Devueltos" },
  { value: "unknown", label: "Sin fecha límite válida" },
];

const LOAN_STATUS = {
  returned: {
    value: "returned",
    label: "Devuelto",
    color: "#15803d",
    background: "#dcfce7",
  },
  unknown: {
    value: "unknown",
    label: "Fecha no disponible",
    color: "#475569",
    background: "#f1f5f9",
  },
  overdue: {
    value: "overdue",
    label: "Vencido",
    color: "#b91c1c",
    background: "#fee2e2",
  },
  active: {
    value: "active",
    label: "Activo",
    color: "#0369a1",
    background: "#e0f2fe",
  },
};

// =====================================================
// GENERAL DATA HELPERS
// =====================================================

function getRecords(value) {
  return Array.isArray(value)
    ? value.filter(
        (record) =>
          record !== null &&
          typeof record === "object"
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

function isActiveRecord(record) {
  return (
    record?.is_active === true ||
    record?.is_active === 1 ||
    record?.is_active === "1"
  );
}

function hasAvailableUnits(plan) {
  const availableUnits = Number(
    plan?.available_units
  );

  return (
    Number.isSafeInteger(availableUnits) &&
    availableUnits > 0
  );
}

function isValidIdentifier(value) {
  const identifier = Number(value);

  return (
    Number.isSafeInteger(identifier) &&
    identifier > 0
  );
}

function requiresDataRefresh(error) {
  return (
    error?.status === 409 ||
    !error?.status ||
    error.status >= 500
  );
}

// =====================================================
// LOAN BUSINESS HELPERS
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

function hasUnknownDeadline(loan) {
  return (
    !isReturned(loan) &&
    getTimestamp(loan?.due_at) === null
  );
}

function isOverdue(loan, currentTime) {
  return (
    !isReturned(loan) &&
    isDeadlineOverdue(
      loan?.due_at,
      currentTime
    )
  );
}

function getLoanStatus(loan, currentTime) {
  if (isReturned(loan)) {
    return LOAN_STATUS.returned;
  }

  if (hasUnknownDeadline(loan)) {
    return LOAN_STATUS.unknown;
  }

  if (isOverdue(loan, currentTime)) {
    return LOAN_STATUS.overdue;
  }

  return LOAN_STATUS.active;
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

function getEngineer(loan, engineers) {
  return engineers.find(
    (engineer) =>
      String(engineer.id) ===
      String(loan.engineer_id)
  );
}

function getEngineerName(loan, engineers) {
  return (
    loan.engineer?.full_name ||
    getEngineer(loan, engineers)?.full_name ||
    "No identificado"
  );
}

function getEngineerCode(loan, engineers) {
  return (
    loan.engineer?.employee_code ||
    getEngineer(loan, engineers)?.employee_code ||
    ""
  );
}

function getEngineerLoans(loans, engineerId) {
  return loans.filter(
    (loan) =>
      String(loan.engineer_id) ===
        String(engineerId) &&
      !isReturned(loan)
  );
}

// =====================================================
// LOAN STATISTICS
// =====================================================

function calculateStatistics(loans, currentTime) {
  const statistics = {
    total: loans.length,
    pending: 0,
    active: 0,
    overdue: 0,
    returned: 0,
    unknown: 0,
  };

  loans.forEach((loan) => {
    const status = getLoanStatus(
      loan,
      currentTime
    ).value;

    if (status === "returned") {
      statistics.returned += 1;
      return;
    }

    statistics.pending += 1;
    statistics[status] += 1;
  });

  return statistics;
}

// =====================================================
// SEARCH AND FILTER HELPERS
// =====================================================

function filterAvailablePlans(plans, search) {
  const normalizedSearch = normalizeText(search);

  return plans.filter((plan) => {
    const searchableText = normalizeText(
      [
        plan.code,
        plan.title,
        plan.description,
        plan.category?.name,
      ]
        .filter(Boolean)
        .join(" ")
    );

    return searchableText.includes(
      normalizedSearch
    );
  });
}

function filterActiveEngineers(engineers, search) {
  const normalizedSearch = normalizeText(search);

  return engineers.filter((engineer) => {
    const searchableText = normalizeText(
      [
        engineer.employee_code,
        engineer.full_name,
        engineer.email,
      ]
        .filter(Boolean)
        .join(" ")
    );

    return searchableText.includes(
      normalizedSearch
    );
  });
}

function filterLoanHistory(
  loans,
  engineers,
  filters,
  currentTime
) {
  const normalizedSearch = normalizeText(
    filters.search
  );

  return loans
    .filter((loan) => {
      const searchableText = normalizeText(
        [
          loan.id,
          `#${loan.id}`,
          getPlanCode(loan),
          getPlanTitle(loan),
          getEngineerName(loan, engineers),
          getEngineerCode(loan, engineers),
          loan.category_name_snapshot,
        ]
          .filter(Boolean)
          .join(" ")
      );

      const matchesSearch =
        searchableText.includes(
          normalizedSearch
        );

      const status = getLoanStatus(
        loan,
        currentTime
      ).value;

      const matchesStatus =
        filters.status === "all" ||
        (
          filters.status === "pending" &&
          !isReturned(loan)
        ) ||
        status === filters.status;

      return matchesSearch && matchesStatus;
    })
    .sort(
      (first, second) =>
        Number(second.id) - Number(first.id)
    );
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

        {description && (
          <p>{description}</p>
        )}
      </div>

      {actions && (
        <div
          className="pa-form-actions"
          style={{
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          {actions}
        </div>
      )}
    </div>
  );
}

// =====================================================
// LOAN STATUS INDICATOR
// =====================================================

function LoanStatus({
  loan,
  currentTime,
}) {
  const status = getLoanStatus(
    loan,
    currentTime
  );

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
        padding: "6px 11px",
        borderRadius: "20px",
        backgroundColor: status.background,
        color: status.color,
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
          backgroundColor: status.color,
        }}
      />

      {status.label}
    </span>
  );
}

// =====================================================
// LOAN SUMMARY COMPONENT
// =====================================================

function LoanSummary({ statistics }) {
  const indicators = [
    {
      title: "Total de préstamos",
      value: statistics.total,
      description: "Movimientos registrados",
      icon: "▤",
      variant: "info",
    },
    {
      title: "Pendientes de devolución",
      value: statistics.pending,
      description: "Préstamos todavía abiertos",
      icon: "⇄",
      variant:
        statistics.pending > 0
          ? "warning"
          : "success",
    },
    {
      title: "Activos sin vencer",
      value: statistics.active,
      description: "Dentro del plazo permitido",
      icon: "◷",
      variant: "info",
    },
    {
      title: "Préstamos vencidos",
      value: statistics.overdue,
      description: "Requieren atención",
      icon: "!",
      variant:
        statistics.overdue > 0
          ? "danger"
          : statistics.unknown > 0
            ? "warning"
            : "success",
    },
    {
      title: "Préstamos devueltos",
      value: statistics.returned,
      description: "Movimientos completados",
      icon: "✓",
      variant: "success",
    },
  ];

  if (statistics.unknown > 0) {
    indicators.push({
      title: "Fechas no disponibles",
      value: statistics.unknown,
      description: "Préstamos pendientes de revisión",
      icon: "?",
      variant: "warning",
    });
  }

  return (
    <section
      className="pa-stats-grid"
      aria-label="Estadísticas de préstamos"
      style={{
        marginBottom: "20px",
      }}
    >
      {indicators.map((indicator) => (
        <StatCard
          key={indicator.title}
          title={indicator.title}
          value={indicator.value}
          description={indicator.description}
          icon={indicator.icon}
          variant={indicator.variant}
        />
      ))}
    </section>
  );
}

// =====================================================
// OPERATIONAL ALERT
// =====================================================

function OperationalAlert({
  statistics,
  onViewOverdue,
}) {
  const hasOverdue = statistics.overdue > 0;
  const hasUnknown = statistics.unknown > 0;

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
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "16px",
        padding: "18px",
        marginBottom: "20px",
        borderRadius: "12px",
        border: `1px solid ${color}33`,
        borderLeft: `4px solid ${color}`,
        backgroundColor: background,
        color,
      }}
    >
      <div
        style={{
          flex: "1 1 240px",
        }}
      >
        <strong>
          {hasOverdue
            ? "Atención: préstamos vencidos"
            : hasUnknown
              ? "Información pendiente de revisión"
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
            ? `Existen ${statistics.overdue} préstamos vencidos que requieren devolución.`
            : hasUnknown
              ? "Existen préstamos sin una fecha límite válida."
              : "No se encontraron préstamos vencidos en los registros cargados."}
        </p>

        {hasOverdue && hasUnknown && (
          <p style={{ fontSize: "13px" }}>
            También existen {statistics.unknown} préstamos
            con fechas pendientes de revisión.
          </p>
        )}
      </div>

      {hasOverdue && (
        <button
          type="button"
          className="pa-secondary-button"
          onClick={onViewOverdue}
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
// SELECTED PLAN INFORMATION
// =====================================================

function SelectedPlanInformation({ plan }) {
  const totalUnits = Number(plan.total_units);
  const availableUnits = Number(plan.available_units);

  const percentage =
    Number.isFinite(totalUnits) &&
    Number.isFinite(availableUnits) &&
    totalUnits > 0
      ? Math.max(
          0,
          Math.min(
            100,
            (availableUnits / totalUnits) * 100
          )
        )
      : 0;

  return (
    <section
      className="pa-panel"
      style={{
        borderLeft: "4px solid #2563eb",
      }}
    >
      <h3>Información del plano</h3>

      <p>
        <strong>Código:</strong> {plan.code}
      </p>

      <p>
        <strong>Nombre:</strong> {plan.title}
      </p>

      <p>
        <strong>Categoría:</strong>{" "}
        {plan.category?.name || "Sin categoría"}
      </p>

      <p>
        <strong>Unidades totales:</strong>{" "}
        {plan.total_units}
      </p>

      <p>
        <strong>Unidades disponibles:</strong>{" "}

        <span
          style={{
            color: "#15803d",
            fontWeight: 700,
          }}
        >
          {plan.available_units}
        </span>
      </p>

      <progress
        value={percentage}
        max={100}
        aria-label="Disponibilidad del plano seleccionado"
        style={{
          display: "block",
          width: "100%",
          height: "10px",
          marginTop: "12px",
          accentColor: "#15803d",
        }}
      />

      <small
        style={{
          display: "block",
          marginTop: "8px",
          color: "#64748b",
        }}
      >
        {Math.round(percentage)}% de unidades disponibles
      </small>
    </section>
  );
}

// =====================================================
// ENGINEER LOAN CAPACITY
// =====================================================

function EngineerCapacity({
  engineer,
  pendingLoans,
  overdueLoans,
  unknownLoans,
}) {
  const usedCapacity = pendingLoans.length;

  const remainingCapacity = Math.max(
    0,
    MAX_ACTIVE_LOANS - usedCapacity
  );

  const blocked =
    overdueLoans.length > 0 ||
    unknownLoans.length > 0 ||
    usedCapacity >= MAX_ACTIVE_LOANS;

  const color = blocked
    ? "#b91c1c"
    : remainingCapacity === 1
      ? "#b45309"
      : "#15803d";

  return (
    <section
      className="pa-panel"
      style={{
        borderLeft: `4px solid ${color}`,
      }}
    >
      <h3>Información del ingeniero</h3>

      <p>
        <strong>Nombre:</strong>{" "}
        {engineer.full_name}
      </p>

      <p>
        <strong>Código:</strong>{" "}
        {engineer.employee_code}
      </p>

      <p>
        <strong>Préstamos pendientes:</strong>{" "}
        {usedCapacity} / {MAX_ACTIVE_LOANS}
      </p>

      <p>
        <strong>Préstamos vencidos:</strong>{" "}
        {overdueLoans.length}
      </p>

      {unknownLoans.length > 0 && (
        <p>
          <strong>Fechas sin verificar:</strong>{" "}
          {unknownLoans.length}
        </p>
      )}

      <div
        role="img"
        aria-label={
          `${usedCapacity} préstamos pendientes de un máximo de ${MAX_ACTIVE_LOANS}`
        }
        style={{
          display: "flex",
          gap: "6px",
          marginTop: "14px",
        }}
      >
        {Array.from(
          { length: MAX_ACTIVE_LOANS },
          (_, index) => (
            <span
              key={index}
              style={{
                flex: 1,
                height: "12px",
                borderRadius: "5px",
                backgroundColor:
                  index < usedCapacity
                    ? color
                    : "#e2e8f0",
              }}
            />
          )
        )}
      </div>

      <p
        style={{
          marginTop: "12px",
          color,
          fontWeight: 700,
        }}
      >
        Cupos restantes por límite: {remainingCapacity}
      </p>

      <small
        style={{
          color: "#64748b",
        }}
      >
        {blocked
          ? "El ingeniero no está habilitado para nuevos préstamos en este momento."
          : "El ingeniero cumple las validaciones locales para solicitar un préstamo."}
      </small>
    </section>
  );
}

// =====================================================
// LOAN REGISTRATION FORM
// =====================================================

function LoanForm({
  form,
  planSearch,
  engineerSearch,
  availablePlans,
  activeEngineers,
  filteredPlans,
  filteredEngineers,
  selectedPlan,
  selectedEngineer,
  pendingLoans,
  overdueLoans,
  unknownLoans,
  busy,
  disabled,
  canCreateLoan,
  error,
  onChange,
  onPlanSearch,
  onEngineerSearch,
  onSubmit,
  onCancel,
}) {
  return (
    <section
      id="loan-registration-form"
      className="pa-panel pa-create-panel"
      aria-busy={busy}
      style={{
        borderLeft: "4px solid #2563eb",
        marginBottom: "24px",
      }}
    >
      <div className="pa-form-heading">
        <h2>Registrar nuevo préstamo</h2>

        <p>
          Selecciona un plano disponible y un
          ingeniero autorizado.
        </p>
      </div>

      <form
        className="pa-create-form"
        onSubmit={onSubmit}
      >
        {/* Plan search */}

        <SearchInput
          name="loan-plan-search"
          label="Buscar plano"
          value={planSearch}
          onChange={onPlanSearch}
          placeholder="Código o nombre del plano..."
          helperText="Solo se muestran planos activos con existencias."
          resultCount={filteredPlans.length}
          totalCount={availablePlans.length}
          disabled={disabled}
        />

        {/* Engineer search */}

        <SearchInput
          name="loan-engineer-search"
          label="Buscar ingeniero"
          value={engineerSearch}
          onChange={onEngineerSearch}
          placeholder="Código, nombre o correo..."
          helperText="Busca entre los ingenieros activos."
          resultCount={filteredEngineers.length}
          totalCount={activeEngineers.length}
          disabled={disabled}
        />

        {/* Plan selection */}

        <label>
          Plano disponible *

          <select
            name="plan_id"
            required
            value={form.plan_id}
            onChange={onChange}
            disabled={disabled}
          >
            <option value="">
              Selecciona un plano
            </option>

            {filteredPlans.map((plan) => (
              <option
                key={plan.id}
                value={String(plan.id)}
              >
                {plan.code} - {plan.title}
                {" "}({plan.available_units} disponibles)
              </option>
            ))}
          </select>
        </label>

        {/* Engineer selection */}

        <label>
          Ingeniero responsable *

          <select
            name="engineer_id"
            required
            value={form.engineer_id}
            onChange={onChange}
            disabled={disabled}
          >
            <option value="">
              Selecciona un ingeniero
            </option>

            {filteredEngineers.map((engineer) => (
              <option
                key={engineer.id}
                value={String(engineer.id)}
              >
                {engineer.employee_code}
                {" - "}
                {engineer.full_name}
              </option>
            ))}
          </select>
        </label>

        {/* Selected plan details */}

        {selectedPlan && (
          <SelectedPlanInformation
            plan={selectedPlan}
          />
        )}

        {/* Engineer capacity details */}

        {selectedEngineer && (
          <EngineerCapacity
            engineer={selectedEngineer}
            pendingLoans={pendingLoans}
            overdueLoans={overdueLoans}
            unknownLoans={unknownLoans}
          />
        )}

        {/* Business rule warnings */}

        {pendingLoans.length >= MAX_ACTIVE_LOANS && (
          <p
            className="pa-create-error pa-create-full"
            role="alert"
          >
            El ingeniero alcanzó el máximo de tres
            préstamos pendientes.
          </p>
        )}

        {overdueLoans.length > 0 && (
          <p
            className="pa-create-error pa-create-full"
            role="alert"
          >
            El ingeniero tiene préstamos vencidos.
            Debe realizar las devoluciones correspondientes
            antes de solicitar nuevos planos.
          </p>
        )}

        {unknownLoans.length > 0 && (
          <p
            className="pa-create-error pa-create-full"
            role="alert"
          >
            No es posible verificar todos los
            vencimientos del ingeniero. Actualiza
            la información antes de continuar.
          </p>
        )}

        {availablePlans.length === 0 && (
          <p className="pa-create-error pa-create-full">
            No hay planos disponibles para préstamo.
          </p>
        )}

        {activeEngineers.length === 0 && (
          <p className="pa-create-error pa-create-full">
            No hay ingenieros activos registrados.
          </p>
        )}

        {availablePlans.length > 0 &&
          filteredPlans.length === 0 && (
            <p className="pa-create-full">
              No se encontraron planos con la búsqueda actual.
            </p>
          )}

        {activeEngineers.length > 0 &&
          filteredEngineers.length === 0 && (
            <p className="pa-create-full">
              No se encontraron ingenieros con la búsqueda actual.
            </p>
          )}

        {/* Business rule information */}

        <div
          className="pa-create-full"
          role="note"
          style={{
            padding: "14px",
            borderRadius: "10px",
            border: "1px solid #bfdbfe",
            backgroundColor: "#eff6ff",
            color: "#1e40af",
            fontSize: "13px",
            lineHeight: 1.7,
          }}
        >
          <strong>Condiciones del préstamo</strong>

          <p style={{ marginBottom: 0 }}>
            El ingeniero debe estar activo, contar con
            cupo disponible y no tener préstamos vencidos.
            El plano debe tener existencias disponibles.
            La fecha límite será establecida por el servidor.
          </p>
        </div>

        {error && (
          <div className="pa-create-full">
            <ErrorMessage
              title="No se pudo registrar el préstamo"
              message={error}
              variant="error"
            />
          </div>
        )}

        {/* Form actions */}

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
            disabled={!canCreateLoan}
          >
            {busy
              ? "Registrando..."
              : "Confirmar préstamo"}
          </button>
        </div>
      </form>
    </section>
  );
}

// =====================================================
// LOAN HISTORY FILTERS
// =====================================================

function LoanFilters({
  filters,
  totalCount,
  resultCount,
  onFilterChange,
  onClear,
}) {
  const hasActiveFilters =
    filters.search !== "" ||
    filters.status !== "all";

  return (
    <section
      aria-label="Filtros del historial de préstamos"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        padding: "18px",
        marginBottom: "20px",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        backgroundColor: "#f8fafc",
      }}
    >
      <div>
        <h3
          style={{
            margin: "0 0 6px",
            color: "#172b4d",
            fontSize: "16px",
          }}
        >
          Búsqueda y filtros
        </h3>

        <p
          style={{
            margin: 0,
            color: "#64748b",
            fontSize: "13px",
          }}
        >
          Consulta los movimientos registrados
          y su estado actual.
        </p>
      </div>

      <SearchInput
        name="loan-history-search"
        label="Buscar préstamos"
        value={filters.search}
        onChange={(value) =>
          onFilterChange("search", value)
        }
        placeholder="Buscar préstamo, plano o ingeniero..."
        helperText="Puedes buscar por ID, código, nombre o categoría."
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
        <label
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            fontSize: "13px",
            fontWeight: 600,
            color: "#334155",
          }}
        >
          Estado del préstamo

          <select
            value={filters.status}
            onChange={(event) =>
              onFilterChange(
                "status",
                event.target.value
              )
            }
          >
            {STATUS_OPTIONS.map((option) => (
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
          disabled={!hasActiveFilters}
          style={{
            minHeight: "42px",
          }}
        >
          Limpiar filtros
        </button>
      </div>
    </section>
  );
}

// =====================================================
// EMPTY HISTORY COMPONENT
// =====================================================

function EmptyHistory({
  totalCount,
  onClear,
  hasActiveFilters,
}) {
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
        ⇄
      </span>

      <strong>
        {totalCount === 0
          ? "No hay préstamos registrados"
          : "No se encontraron resultados"}
      </strong>

      <p
        style={{
          margin: 0,
          color: "#64748b",
          fontSize: "13px",
        }}
      >
        {totalCount === 0
          ? "Los movimientos registrados aparecerán en este historial."
          : "Modifica los filtros o realiza otra búsqueda."}
      </p>

      {hasActiveFilters && (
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
// LOAN HISTORY TABLE
// =====================================================

function LoanHistoryTable({
  loans,
  engineers,
  currentTime,
  totalCount,
  canManage,
  disabled,
  returningId,
  hasActiveFilters,
  onReturn,
  onClear,
}) {
  return (
    <div className="pa-catalog__table-wrap">
      <table
        className="pa-catalog__table"
        aria-label="Historial de préstamos"
      >
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Plano</th>
            <th scope="col">Ingeniero</th>
            <th scope="col">Fecha de préstamo</th>
            <th scope="col">Fecha límite</th>
            <th scope="col">Fecha de devolución</th>
            <th scope="col">Estado</th>

            {canManage && (
              <th scope="col">Acciones</th>
            )}
          </tr>
        </thead>

        <tbody>
          {loans.map((loan) => {
            const overdue = isOverdue(
              loan,
              currentTime
            );

            const returned = isReturned(loan);

            return (
              <tr key={loan.id}>
                <td>
                  <strong
                    style={{
                      color: "#1d4ed8",
                    }}
                  >
                    #{loan.id}
                  </strong>
                </td>

                <td>
                  <strong>
                    {getPlanCode(loan)}
                  </strong>

                  <small
                    style={{
                      display: "block",
                      marginTop: "5px",
                      color: "#64748b",
                    }}
                  >
                    {getPlanTitle(loan)}
                  </small>

                  {loan.category_name_snapshot && (
                    <small
                      style={{
                        display: "block",
                        marginTop: "4px",
                        color: "#64748b",
                      }}
                    >
                      {loan.category_name_snapshot}
                    </small>
                  )}
                </td>

                <td>
                  <strong>
                    {getEngineerName(
                      loan,
                      engineers
                    )}
                  </strong>

                  {getEngineerCode(loan, engineers) && (
                    <small
                      style={{
                        display: "block",
                        marginTop: "4px",
                        color: "#64748b",
                      }}
                    >
                      {getEngineerCode(
                        loan,
                        engineers
                      )}
                    </small>
                  )}
                </td>

                <td>
                  {formatDate(loan.loaned_at)}
                </td>

                <td>
                  <span
                    style={{
                      color: overdue
                        ? "#b91c1c"
                        : "inherit",
                      fontWeight: overdue
                        ? 600
                        : 400,
                    }}
                  >
                    {formatDate(loan.due_at)}
                  </span>
                </td>

                <td>
                  {formatDate(getReturnDate(loan))}
                </td>

                <td>
                  <LoanStatus
                    loan={loan}
                    currentTime={currentTime}
                  />
                </td>

                {canManage && (
                  <td>
                    {returned ? (
                      <span
                        style={{
                          color: "#15803d",
                          fontSize: "12px",
                          fontWeight: 600,
                        }}
                      >
                        ✓ Completado
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="pa-secondary-button"
                        disabled={
                          disabled ||
                          !isValidIdentifier(loan.id)
                        }
                        onClick={() => onReturn(loan)}
                        aria-label={
                          `Registrar devolución del préstamo ${loan.id}`
                        }
                        style={{
                          color: "#0f766e",
                          borderColor: "#99f6e4",
                        }}
                      >
                        {String(returningId) === String(loan.id)
                          ? "Procesando..."
                          : "Registrar devolución"}
                      </button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}

          {loans.length === 0 && (
            <tr>
              <td
                colSpan={canManage ? 8 : 7}
                className="pa-catalog__empty"
              >
                <EmptyHistory
                  totalCount={totalCount}
                  hasActiveFilters={hasActiveFilters}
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
// PAGINATION COMPONENT
// =====================================================

function LoanPagination({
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
      style={{
        marginTop: "20px",
      }}
    >
      <p
        style={{
          color: "#64748b",
          fontSize: "13px",
        }}
      >
        {totalRecords > 0
          ? `Mostrando ${formatNumber(firstRecord)}–${formatNumber(lastRecord)} de ${formatNumber(totalRecords)} préstamos`
          : "No hay resultados para mostrar"}
      </p>

      <nav
        className="pa-form-actions"
        aria-label="Paginación de préstamos"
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
            color: "#334155",
            fontSize: "13px",
            fontWeight: 600,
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
          onClick={() => onPageChange(totalPages)}
          aria-label="Última página"
        >
          »
        </button>
      </nav>
    </div>
  );
}

// =====================================================
// MAIN LOANS COMPONENT
// =====================================================

export default function Loans({
  plans = [],
  engineers = [],
  loans = [],
  onRefresh,
  canOperate = false,
}) {
  // ===================================================
  // NORMALIZED APPLICATION DATA
  // ===================================================

  const planRecords = getRecords(plans);
  const engineerRecords = getRecords(engineers);
  const loanRecords = getRecords(loans);

  const canManage =
    canOperate &&
    typeof onRefresh === "function";

  // ===================================================
  // REGISTRATION STATE
  // ===================================================

  const [form, setForm] = useState({
    ...EMPTY_FORM,
  });

  const [showForm, setShowForm] =
    useState(false);

  const [planSearch, setPlanSearch] =
    useState("");

  const [engineerSearch, setEngineerSearch] =
    useState("");

  const [formError, setFormError] =
    useState("");

  // ===================================================
  // FILTER STATE
  // ===================================================

  const [filters, setFilters] = useState({
    ...DEFAULT_FILTERS,
  });

  const [page, setPage] =
    useState(1);

  // ===================================================
  // OPERATION STATE
  // ===================================================

  const [busy, setBusy] =
    useState(false);

  const [returningId, setReturningId] =
    useState(null);

  const [refreshing, setRefreshing] =
    useState(false);

  const [refreshRequired, setRefreshRequired] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [lastUpdated, setLastUpdated] =
    useState(null);

  const operationRef = useRef(false);

  const formContainerRef = useRef(null);

  const historyRef = useRef(null);

  // ===================================================
  // CURRENT TIME MANAGEMENT
  // ===================================================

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

  const operationInProgress =
    busy ||
    refreshing ||
    returningId !== null;

  // ===================================================
  // LOAN STATISTICS
  // ===================================================

  const statistics = calculateStatistics(
    loanRecords,
    currentTime
  );

  // ===================================================
  // AVAILABLE PLANS AND ACTIVE ENGINEERS
  // ===================================================

  const availablePlans = planRecords.filter(
    (plan) =>
      isActiveRecord(plan) &&
      hasAvailableUnits(plan) &&
      isValidIdentifier(plan.id)
  );

  const activeEngineers = engineerRecords.filter(
    (engineer) =>
      isActiveRecord(engineer) &&
      isValidIdentifier(engineer.id)
  );

  const filteredPlans = filterAvailablePlans(
    availablePlans,
    planSearch
  );

  const filteredEngineers = filterActiveEngineers(
    activeEngineers,
    engineerSearch
  );

  // ===================================================
  // SELECTED RECORDS
  // ===================================================

  const selectedPlan = filteredPlans.find(
    (plan) =>
      String(plan.id) === form.plan_id
  );

  const selectedEngineer = filteredEngineers.find(
    (engineer) =>
      String(engineer.id) === form.engineer_id
  );

  const selectedEngineerLoans = selectedEngineer
    ? getEngineerLoans(
        loanRecords,
        selectedEngineer.id
      )
    : [];

  const selectedEngineerOverdueLoans =
    selectedEngineerLoans.filter(
      (loan) => isOverdue(loan, currentTime)
    );

  const selectedEngineerUnknownLoans =
    selectedEngineerLoans.filter(
      hasUnknownDeadline
    );

  const hasReachedLimit =
    selectedEngineerLoans.length >= MAX_ACTIVE_LOANS;

  const hasOverdueLoans =
    selectedEngineerOverdueLoans.length > 0;

  const hasUnknownDeadlines =
    selectedEngineerUnknownLoans.length > 0;

  const canCreateLoan =
    canManage &&
    showForm &&
    Boolean(selectedPlan) &&
    Boolean(selectedEngineer) &&
    !hasReachedLimit &&
    !hasOverdueLoans &&
    !hasUnknownDeadlines &&
    !operationInProgress &&
    !refreshRequired;

  // ===================================================
  // LOAN HISTORY FILTERS
  // ===================================================

  const filteredLoans = filterLoanHistory(
    loanRecords,
    engineerRecords,
    filters,
    currentTime
  );

  const hasActiveFilters =
    filters.search !== "" ||
    filters.status !== "all";

  // ===================================================
  // PAGINATION
  // ===================================================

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
  // FORM MANAGEMENT
  // ===================================================

  function handleChange(event) {
    const { name, value } = event.target;

    if (
      name !== "plan_id" &&
      name !== "engineer_id"
    ) {
      return;
    }

    if (operationRef.current) {
      return;
    }

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setFormError("");
  }

  function handlePlanSearch(value) {
    if (operationRef.current) {
      return;
    }

    setPlanSearch(value);

    const matchingPlans = filterAvailablePlans(
      availablePlans,
      value
    );

    setForm((current) => ({
      ...current,
      plan_id: matchingPlans.some(
        (plan) =>
          String(plan.id) === current.plan_id
      )
        ? current.plan_id
        : "",
    }));

    setFormError("");
  }

  function handleEngineerSearch(value) {
    if (operationRef.current) {
      return;
    }

    setEngineerSearch(value);

    const matchingEngineers = filterActiveEngineers(
      activeEngineers,
      value
    );

    setForm((current) => ({
      ...current,
      engineer_id: matchingEngineers.some(
        (engineer) =>
          String(engineer.id) === current.engineer_id
      )
        ? current.engineer_id
        : "",
    }));

    setFormError("");
  }

  function resetForm() {
    setForm({ ...EMPTY_FORM });
    setPlanSearch("");
    setEngineerSearch("");
    setFormError("");
  }

  function openForm() {
    if (
      !canManage ||
      operationRef.current ||
      operationInProgress ||
      refreshRequired
    ) {
      return;
    }

    resetForm();

    setError("");
    setSuccess("");
    setShowForm(true);

    window.requestAnimationFrame(() => {
      formContainerRef.current?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    });
  }

  function closeForm() {
    if (operationRef.current) {
      return;
    }

    resetForm();
    setShowForm(false);
  }

  // ===================================================
  // FILTER MANAGEMENT
  // ===================================================

  function handleFilterChange(field, value) {
    if (
      field !== "search" &&
      field !== "status"
    ) {
      return;
    }

    if (
      field === "status" &&
      !STATUS_OPTIONS.some(
        (option) => option.value === value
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
    setFilters({
      ...DEFAULT_FILTERS,
    });

    setPage(1);
  }

  function showOverdueLoans() {
    setFilters({
      search: "",
      status: "overdue",
    });

    setPage(1);

    window.requestAnimationFrame(() => {
      historyRef.current?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    });
  }

  function handlePageChange(nextPage) {
    if (!Number.isSafeInteger(nextPage)) {
      return;
    }

    setPage(
      Math.min(
        Math.max(nextPage, 1),
        totalPages
      )
    );
  }

  // ===================================================
  // DATA SYNCHRONIZATION
  // ===================================================

  async function reloadLoans() {
    if (typeof onRefresh !== "function") {
      setRefreshRequired(true);
      return false;
    }

    setRefreshing(true);

    try {
      await onRefresh();

      const updatedAt = Date.now();

      setCurrentTime(updatedAt);
      setLastUpdated(updatedAt);
      setRefreshRequired(false);
      setError("");

      return true;
    } catch {
      setRefreshRequired(true);

      setError(
        "No fue posible actualizar los préstamos y el inventario. Actualiza la información antes de realizar otra operación."
      );

      return false;
    } finally {
      setRefreshing(false);
    }
  }

  async function handleManualRefresh() {
    if (
      operationRef.current ||
      operationInProgress ||
      typeof onRefresh !== "function"
    ) {
      return;
    }

    operationRef.current = true;

    setError("");
    setSuccess("");

    try {
      const updated = await reloadLoans();

      if (updated) {
        resetForm();
        setShowForm(false);

        setSuccess(
          "Los préstamos y el inventario se actualizaron correctamente."
        );
      }
    } finally {
      operationRef.current = false;
    }
  }

  // ===================================================
  // LOAN VALIDATION
  // ===================================================

  function validateLoan() {
    if (
      !selectedPlan ||
      !isActiveRecord(selectedPlan) ||
      !hasAvailableUnits(selectedPlan)
    ) {
      throw new Error(
        "Selecciona un plano activo con unidades disponibles."
      );
    }

    if (
      !selectedEngineer ||
      !isActiveRecord(selectedEngineer)
    ) {
      throw new Error(
        "Selecciona un ingeniero activo."
      );
    }

    if (
      selectedEngineerLoans.length >=
      MAX_ACTIVE_LOANS
    ) {
      throw new Error(
        "El ingeniero alcanzó el máximo de tres préstamos pendientes."
      );
    }

    const requestTime = Date.now();

    if (
      selectedEngineerLoans.some(
        (loan) => isOverdue(loan, requestTime)
      )
    ) {
      throw new Error(
        "El ingeniero tiene préstamos vencidos."
      );
    }

    if (
      selectedEngineerLoans.some(
        hasUnknownDeadline
      )
    ) {
      throw new Error(
        "No es posible verificar todos los vencimientos del ingeniero."
      );
    }

    const planId = Number(selectedPlan.id);
    const engineerId = Number(selectedEngineer.id);

    if (
      !isValidIdentifier(planId) ||
      !isValidIdentifier(engineerId)
    ) {
      throw new Error(
        "Los registros seleccionados no son válidos."
      );
    }

    return {
      plan_id: planId,
      engineer_id: engineerId,
    };
  }

  // ===================================================
  // CREATE LOAN
  // ===================================================

  async function createLoan(event) {
    event.preventDefault();

    if (
      !canManage ||
      !showForm ||
      operationRef.current ||
      operationInProgress ||
      refreshRequired
    ) {
      return;
    }

    setError("");
    setFormError("");
    setSuccess("");

    let payload;

    try {
      payload = validateLoan();
    } catch (err) {
      setFormError(
        err?.message ||
          "Verifica los datos seleccionados."
      );

      return;
    }

    operationRef.current = true;

    setBusy(true);

    try {
      const result = await apiRequest(
        "/loans",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );

      const createdLoan = result?.data;

      const loanReference = createdLoan?.id
        ? ` #${createdLoan.id}`
        : "";

      const dueDate = getTimestamp(
        createdLoan?.due_at
      );

      const dueMessage = dueDate !== null
        ? ` Fecha límite: ${formatDate(createdLoan.due_at)}.`
        : "";

      setSuccess(
        `Préstamo${loanReference} registrado correctamente.${dueMessage}`
      );

      resetForm();
      setShowForm(false);
      clearFilters();

      await reloadLoans();
    } catch (err) {
      const message =
        err?.message ||
        "No fue posible registrar el préstamo.";

      if (requiresDataRefresh(err)) {
        setRefreshRequired(true);

        resetForm();
        setShowForm(false);

        setError(
          `${message} Actualiza la información y verifica el historial antes de volver a intentarlo.`
        );
      } else {
        setFormError(message);
      }
    } finally {
      setBusy(false);

      operationRef.current = false;
    }
  }

  // ===================================================
  // REGISTER RETURN
  // ===================================================

  async function returnLoan(loan) {
    if (
      !canManage ||
      operationRef.current ||
      operationInProgress ||
      refreshRequired ||
      showForm
    ) {
      return;
    }

    if (!isValidIdentifier(loan?.id)) {
      setError(
        "El identificador del préstamo no es válido."
      );

      return;
    }

    const currentLoan = loanRecords.find(
      (item) =>
        String(item.id) === String(loan.id)
    );

    if (
      !currentLoan ||
      isReturned(currentLoan)
    ) {
      setError(
        "El préstamo ya fue devuelto o no está disponible."
      );

      return;
    }

    const confirmed = window.confirm(
      `¿Confirmas la devolución del préstamo #${currentLoan.id}?\n\n` +
      `Plano: ${getPlanCode(currentLoan)} - ${getPlanTitle(currentLoan)}\n` +
      `Ingeniero: ${getEngineerName(currentLoan, engineerRecords)}\n` +
      `Fecha límite: ${formatDate(currentLoan.due_at)}\n\n` +
      "La devolución actualizará las existencias del inventario."
    );

    if (!confirmed) {
      return;
    }

    operationRef.current = true;

    setReturningId(currentLoan.id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/loans/${Number(currentLoan.id)}/returns`,
        {
          method: "POST",
          body: JSON.stringify({}),
        }
      );

      setSuccess(
        `Devolución del préstamo #${currentLoan.id} registrada correctamente.`
      );

      await reloadLoans();
    } catch (err) {
      const message =
        err?.message ||
        "No fue posible registrar la devolución.";

      if (requiresDataRefresh(err)) {
        setRefreshRequired(true);

        setError(
          `${message} Actualiza la información y verifica el estado del préstamo antes de volver a intentarlo.`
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
  // LOANS MODULE INTERFACE
  // ===================================================

  return (
    <section
      className="pa-catalog"
      aria-busy={operationInProgress}
    >
      {/* Module heading */}

      <SectionHeader
        title="Gestión de préstamos"
        description="Controla la circulación de planos, los vencimientos y las devoluciones."
        actions={
          <>
            {typeof onRefresh === "function" && (
              <button
                type="button"
                className="pa-secondary-button"
                onClick={handleManualRefresh}
                disabled={
                  operationInProgress ||
                  showForm
                }
              >
                {refreshing
                  ? "Actualizando..."
                  : "↻ Actualizar información"}
              </button>
            )}

            {canManage && (
              <button
                type="button"
                className="pa-primary-button"
                onClick={
                  showForm
                    ? closeForm
                    : openForm
                }
                disabled={
                  operationInProgress ||
                  refreshRequired
                }
                aria-expanded={showForm}
                aria-controls={
                  showForm
                    ? "loan-registration-form"
                    : undefined
                }
              >
                {showForm
                  ? "Cerrar formulario"
                  : "+ Nuevo préstamo"}
              </button>
            )}
          </>
        }
      />

      {/* Last successful data refresh */}

      {lastUpdated !== null && (
        <small
          style={{
            display: "block",
            color: "#64748b",
            marginBottom: "16px",
          }}
        >
          Última actualización:{" "}
          {formatDate(lastUpdated)}
        </small>
      )}

      {/* System error notifications */}

      {error && (
        <ErrorMessage
          title="Error de operación"
          message={error}
          variant="error"
          onDismiss={() => setError("")}
          onRetry={
            refreshRequired &&
            typeof onRefresh === "function"
              ? handleManualRefresh
              : undefined
          }
          loading={refreshing}
          disabled={operationInProgress}
        />
      )}

      {/* Successful operation notifications */}

      {success && (
        <ErrorMessage
          title="Operación exitosa"
          message={success}
          variant="success"
          onDismiss={() => setSuccess("")}
        />
      )}

      {/* Data synchronization warning */}

      {refreshRequired && (
        <section
          role="status"
          style={{
            padding: "16px",
            marginBottom: "20px",
            borderRadius: "10px",
            border: "1px solid #fde68a",
            backgroundColor: "#fffbeb",
            color: "#92400e",
          }}
        >
          <strong>
            Información pendiente de actualización
          </strong>

          <p
            style={{
              fontSize: "13px",
              lineHeight: 1.6,
            }}
          >
            Los registros mostrados podrían estar
            desactualizados. Las operaciones de
            préstamo y devolución permanecerán
            bloqueadas hasta actualizar la información.
          </p>

          <button
            type="button"
            className="pa-secondary-button"
            onClick={handleManualRefresh}
            disabled={
              operationInProgress ||
              typeof onRefresh !== "function"
            }
          >
            {refreshing
              ? "Actualizando..."
              : "Reintentar actualización"}
          </button>
        </section>
      )}

      {/* Loan statistics */}

      <LoanSummary
        statistics={statistics}
      />

      {/* Operational alert */}

      <OperationalAlert
        statistics={statistics}
        onViewOverdue={showOverdueLoans}
      />

      {/* Loan registration form */}

      {showForm && canManage && (
        <div
          ref={formContainerRef}
          style={{
            scrollMarginTop: "120px",
          }}
        >
          <LoanForm
            form={form}
            planSearch={planSearch}
            engineerSearch={engineerSearch}
            availablePlans={availablePlans}
            activeEngineers={activeEngineers}
            filteredPlans={filteredPlans}
            filteredEngineers={filteredEngineers}
            selectedPlan={selectedPlan}
            selectedEngineer={selectedEngineer}
            pendingLoans={selectedEngineerLoans}
            overdueLoans={selectedEngineerOverdueLoans}
            unknownLoans={selectedEngineerUnknownLoans}
            busy={busy}
            disabled={
              operationInProgress ||
              refreshRequired
            }
            canCreateLoan={canCreateLoan}
            error={formError}
            onChange={handleChange}
            onPlanSearch={handlePlanSearch}
            onEngineerSearch={handleEngineerSearch}
            onSubmit={createLoan}
            onCancel={closeForm}
          />
        </div>
      )}

      {/* Loan history section */}

      <div
        ref={historyRef}
        style={{
          scrollMarginTop: "120px",
        }}
      >
        <SectionHeader
          title="Historial de préstamos"
          description="Consulta los movimientos y el estado de cada préstamo registrado."
        />

        <LoanFilters
          filters={filters}
          totalCount={statistics.total}
          resultCount={filteredLoans.length}
          onFilterChange={handleFilterChange}
          onClear={clearFilters}
        />

        <LoanHistoryTable
          loans={visibleLoans}
          engineers={engineerRecords}
          currentTime={currentTime}
          totalCount={statistics.total}
          canManage={canManage}
          disabled={
            operationInProgress ||
            refreshRequired ||
            showForm
          }
          returningId={returningId}
          hasActiveFilters={hasActiveFilters}
          onReturn={returnLoan}
          onClear={clearFilters}
        />

        <LoanPagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalRecords={filteredLoans.length}
          startIndex={startIndex}
          onPageChange={handlePageChange}
        />
      </div>
    </section>
  );
}