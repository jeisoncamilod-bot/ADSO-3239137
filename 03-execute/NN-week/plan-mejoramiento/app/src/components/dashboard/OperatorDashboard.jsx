import { useEffect, useRef, useState } from "react";

import StatCard from "../ui/StatCard";
import SearchInput from "../search/SearchInput";
import ErrorMessage from "../ui/ErrorMessage";

import {
  getTimestamp,
  getDateKey,
  formatDateTime,
  formatLongDate,
  isOverdue as isDeadlineOverdue,
  isUpcomingDeadline,
  getDelayDays as calculateDelayDays,
  getRemainingHours as calculateRemainingHours,
  getReturnCompliance as calculateReturnCompliance,
} from "../../utils/dates";

// =====================================================
// OPERATOR DASHBOARD CONFIGURATION
// =====================================================

const REFRESH_INTERVAL = 30000;
const MAX_ACTIVE_LOANS = 3;
const RECENT_RECORDS_LIMIT = 5;
const UPCOMING_DEADLINE_HOURS = 48;

const NUMBER_FORMATTER = new Intl.NumberFormat("es-CO", {
  maximumFractionDigits: 1,
});

const SEMANTIC_COLORS = {
  success: "#15803d",
  warning: "#b45309",
  danger: "#b91c1c",
  info: "#0369a1",
  neutral: "#475569",
  operator: "#0f766e",
};

const STATUS_COLORS = {
  success: "#dcfce7",
  warning: "#fef3c7",
  danger: "#fee2e2",
  info: "#e0f2fe",
  neutral: "#f1f5f9",
  operator: "#ccfbf1",
};

const QUICK_ACTIONS = [
  {
    id: "loans",
    icon: "⇄",
    title: "Gestionar préstamos",
    description: "Registra y consulta las entregas de planos.",
    variant: "info",
  },
  {
    id: "returns",
    icon: "↶",
    title: "Gestionar devoluciones",
    description: "Registra la recepción de documentos.",
    variant: "success",
  },
  {
    id: "engineers",
    icon: "♙",
    title: "Gestionar ingenieros",
    description: "Administra los registros de ingenieros.",
    variant: "operator",
  },
  {
    id: "catalog",
    icon: "▤",
    title: "Consultar inventario",
    description: "Verifica la disponibilidad documental.",
    variant: "info",
  },
  {
    id: "reports",
    icon: "▥",
    title: "Consultar reportes",
    description: "Analiza los indicadores operativos.",
    variant: "neutral",
  },
  {
    id: "profile",
    icon: "♙",
    title: "Mi perfil",
    description: "Consulta tu cuenta y permisos de acceso.",
    variant: "operator",
  },
];

const BUSINESS_RULES = [
  `Cada ingeniero puede tener un máximo de ${MAX_ACTIVE_LOANS} préstamos pendientes.`,
  "Los préstamos vencidos impiden registrar nuevos préstamos para el ingeniero afectado.",
  "Solo pueden prestarse planos activos con unidades disponibles.",
  "Las devoluciones deben registrarse para actualizar el inventario.",
  "La administración del inventario corresponde al administrador.",
];

// =====================================================
// GENERAL DATA HELPERS
// =====================================================

function getRecords(value) {
  return Array.isArray(value) ? value : [];
}

function getNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
}

function formatNumber(value) {
  return NUMBER_FORMATTER.format(getNumber(value));
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isActiveRecord(record) {
  return (
    record?.is_active === true ||
    record?.is_active === 1 ||
    record?.is_active === "1"
  );
}

function formatDate(value) {
  return formatDateTime(value, "—");
}

function getPercentageVariant(percentage) {
  if (
    percentage === null ||
    !Number.isFinite(percentage)
  ) {
    return "neutral";
  }

  if (percentage >= 80) {
    return "success";
  }

  if (percentage >= 40) {
    return "warning";
  }

  return "danger";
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
    getTimestamp(loan.due_at) === null
  );
}

function isOverdue(loan, currentTime) {
  return (
    !isReturned(loan) &&
    isDeadlineOverdue(
      loan.due_at,
      currentTime
    )
  );
}

function isUpcoming(loan, currentTime) {
  return (
    !isReturned(loan) &&
    isUpcomingDeadline(
      loan.due_at,
      UPCOMING_DEADLINE_HOURS,
      currentTime
    )
  );
}

function getDelayDays(loan, currentTime) {
  if (!isOverdue(loan, currentTime)) {
    return 0;
  }

  return (
    calculateDelayDays(
      loan.due_at,
      currentTime
    ) ?? 0
  );
}

function getRemainingHours(loan, currentTime) {
  return calculateRemainingHours(
    loan.due_at,
    currentTime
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
    "Plano sin identificar"
  );
}

function getEngineerName(loan, engineers) {
  return (
    loan.engineer?.full_name ||
    engineers.find(
      (engineer) =>
        String(engineer.id) ===
        String(loan.engineer_id)
    )?.full_name ||
    "Ingeniero sin identificar"
  );
}

function getCategoryName(plan, categories) {
  return (
    plan.category?.name ||
    categories.find(
      (category) =>
        String(category.id) ===
        String(plan.category_id)
    )?.name ||
    "Sin categoría"
  );
}

function getReturnCompliance(loan) {
  const result = calculateReturnCompliance(
    loan.due_at,
    getReturnDate(loan)
  );

  switch (result) {
    case "on_time":
      return "A tiempo";

    case "late":
      return "Fuera de plazo";

    default:
      return "Sin fecha verificable";
  }
}

function getLoanStatus(loan, currentTime) {
  if (isReturned(loan)) {
    return "Devuelto";
  }

  if (hasUnknownDeadline(loan)) {
    return "Sin vencimiento verificable";
  }

  if (isOverdue(loan, currentTime)) {
    return "Vencido";
  }

  return "Activo";
}

function getStatusVariant(status) {
  switch (status) {
    case "Devuelto":
    case "A tiempo":
    case "Disponible":
      return "success";

    case "Activo":
      return "info";

    case "Vencido":
    case "Fuera de plazo":
      return "danger";

    default:
      return "warning";
  }
}

// =====================================================
// RECORD SORTING
// =====================================================

function sortByDeadline(first, second) {
  return (
    (getTimestamp(first.due_at) ?? Infinity) -
    (getTimestamp(second.due_at) ?? Infinity)
  );
}

function sortByLoanDate(first, second) {
  return (
    (getTimestamp(second.loaned_at) ?? -Infinity) -
      (getTimestamp(first.loaned_at) ?? -Infinity) ||
    Number(second.id) - Number(first.id)
  );
}

function sortByReturnDate(first, second) {
  return (
    (
      getTimestamp(getReturnDate(second)) ??
      -Infinity
    ) -
      (
        getTimestamp(getReturnDate(first)) ??
        -Infinity
      ) ||
    Number(second.id) - Number(first.id)
  );
}

// =====================================================
// DASHBOARD STATISTICS
// =====================================================

function calculateStatistics(
  plans,
  engineers,
  loans,
  currentTime
) {
  const activePlans = plans.filter(isActiveRecord);

  const availablePlans = activePlans.filter(
    (plan) =>
      getNumber(plan.available_units) > 0
  );

  const availableUnits = activePlans.reduce(
    (total, plan) =>
      total + getNumber(plan.available_units),
    0
  );

  const pendingLoans = loans.filter(
    (loan) => !isReturned(loan)
  );

  const overdueLoans = pendingLoans.filter(
    (loan) => isOverdue(loan, currentTime)
  );

  const upcomingLoans = pendingLoans.filter(
    (loan) => isUpcoming(loan, currentTime)
  );

  const unknownLoans = pendingLoans.filter(
    hasUnknownDeadline
  );

  const returnedLoans = loans.filter(isReturned);

  const today = getDateKey(currentTime);

  const todayLoans = loans.filter(
    (loan) =>
      getDateKey(loan.loaned_at) === today
  );

  const todayReturns = returnedLoans.filter(
    (loan) =>
      getDateKey(getReturnDate(loan)) === today
  );

  const activeEngineers = engineers.filter(
    isActiveRecord
  );

  return {
    activePlans,
    availablePlans,
    availableUnits,
    pendingLoans,
    overdueLoans,
    upcomingLoans,
    unknownLoans,
    returnedLoans,
    todayLoans,
    todayReturns,
    activeEngineers,
  };
}

// =====================================================
// REUSABLE SECTION HEADER
// =====================================================

function SectionHeader({
  title,
  description,
  actionLabel,
  onAction,
  disabled = false,
}) {
  return (
    <div className="pa-catalog__heading">
      <div>
        <h2>{title}</h2>

        {description && (
          <p>{description}</p>
        )}
      </div>

      {actionLabel &&
        typeof onAction === "function" && (
          <button
            type="button"
            className="pa-secondary-button"
            onClick={onAction}
            disabled={disabled}
          >
            {actionLabel}
          </button>
        )}
    </div>
  );
}

// =====================================================
// REUSABLE STATUS INDICATOR
// =====================================================

function StatusIndicator({
  status,
  variant,
}) {
  const selectedVariant =
    variant || getStatusVariant(status);

  const color =
    SEMANTIC_COLORS[selectedVariant] ||
    SEMANTIC_COLORS.neutral;

  const backgroundColor =
    STATUS_COLORS[selectedVariant] ||
    STATUS_COLORS.neutral;

  return (
    <span
      className="pa-catalog__status"
      style={{
        color,
        backgroundColor,
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "6px 10px",
        borderRadius: "20px",
        fontSize: "12px",
        fontWeight: 600,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: "7px",
          height: "7px",
          borderRadius: "50%",
          backgroundColor: color,
          flexShrink: 0,
        }}
      />

      {status}
    </span>
  );
}

// =====================================================
// REUSABLE DATA TABLE
// =====================================================

function DataTable({
  columns,
  records,
  renderRow,
  emptyMessage,
  limit = RECENT_RECORDS_LIMIT,
  label,
}) {
  const visibleRecords = records.slice(
    0,
    limit
  );

  return (
    <>
      <div className="pa-catalog__table-wrap">
        <table
          className="pa-catalog__table"
          aria-label={label}
        >
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column}
                  scope="col"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {visibleRecords.map(renderRow)}

            {visibleRecords.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="pa-catalog__empty"
                >
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {records.length > limit && (
        <small
          style={{
            display: "block",
            marginTop: "12px",
            color: "#64748b",
          }}
        >
          Mostrando {visibleRecords.length} de{" "}
          {records.length} registros.
        </small>
      )}
    </>
  );
}

// =====================================================
// REUSABLE PLAN INFORMATION
// =====================================================

function PlanInformation({ loan }) {
  return (
    <div>
      <strong>{getPlanCode(loan)}</strong>

      <small
        style={{
          display: "block",
          marginTop: "4px",
          color: "#64748b",
        }}
      >
        {getPlanTitle(loan)}
      </small>
    </div>
  );
}

// =====================================================
// OPERATIONAL QUICK ACTIONS
// =====================================================

function QuickActions({
  onNavigate,
  disabled = false,
}) {
  return (
    <section className="pa-panel">
      <SectionHeader
        title="Acciones rápidas"
        description="Accede a los módulos principales de la planoteca."
      />

      <div className="pa-operator-actions">
        {QUICK_ACTIONS.map((action) => {
          const color =
            SEMANTIC_COLORS[action.variant];

          return (
            <button
              key={action.id}
              type="button"
              className="pa-category-tile pa-operator-action"
              onClick={() =>
                onNavigate(action.id)
              }
              disabled={disabled}
              style={{
                borderTop: `3px solid ${color}`,
                textAlign: "left",
                minHeight: "110px",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  color,
                  backgroundColor:
                    STATUS_COLORS[action.variant],
                  fontSize: "24px",
                }}
              >
                {action.icon}
              </span>

              <div>
                <strong>{action.title}</strong>

                <p>{action.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// =====================================================
// PRIORITY ALERT COMPONENT
// =====================================================

function PriorityAlert({
  overdueCount,
  unknownCount,
  onNavigate,
}) {
  const hasOverdue = overdueCount > 0;
  const hasUnknown = unknownCount > 0;

  if (!hasOverdue && !hasUnknown) {
    return (
      <section
        className="pa-panel"
        style={{
          borderLeft: "4px solid #15803d",
          backgroundColor: "#f0fdf4",
        }}
      >
        <h2 style={{ color: "#15803d" }}>
          ✓ Sin préstamos vencidos
        </h2>

        <p>
          Actualmente no hay préstamos pendientes
          fuera del plazo establecido.
        </p>
      </section>
    );
  }

  const color = hasOverdue
    ? SEMANTIC_COLORS.danger
    : SEMANTIC_COLORS.warning;

  return (
    <section
      className="pa-panel pa-operator-alert"
      role="status"
      style={{
        borderLeft: `4px solid ${color}`,
        backgroundColor: hasOverdue
          ? "#fef2f2"
          : "#fffbeb",
      }}
    >
      <h2 style={{ color }}>
        Atención prioritaria
      </h2>

      {hasOverdue && (
        <p>
          Existen <strong>{overdueCount}</strong>{" "}
          préstamos vencidos pendientes de devolución.
        </p>
      )}

      {hasUnknown && (
        <p>
          Existen <strong>{unknownCount}</strong>{" "}
          préstamos cuya fecha límite no se pudo
          verificar.
        </p>
      )}

      <p>
        Revisa los registros pendientes antes de
        continuar con nuevas entregas a los ingenieros
        afectados.
      </p>

      <button
        type="button"
        className="pa-primary-button"
        onClick={() => onNavigate("returns")}
        style={{
          backgroundColor: color,
          borderColor: color,
          color: "#ffffff",
        }}
      >
        Revisar devoluciones pendientes
      </button>
    </section>
  );
}

// =====================================================
// OVERDUE LOANS COMPONENT
// =====================================================

function OverdueLoans({
  loans,
  engineers,
  currentTime,
  onNavigate,
}) {
  const overdueLoans = [...loans].sort(
    sortByDeadline
  );

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Préstamos vencidos"
        description="Documentos que requieren seguimiento prioritario."
        actionLabel="Gestionar devoluciones"
        onAction={() => onNavigate("returns")}
      />

      {overdueLoans.length > 0 && (
        <p
          className="pa-create-error"
          role="status"
        >
          Hay {overdueLoans.length} préstamos
          pendientes fuera del plazo establecido.
        </p>
      )}

      <DataTable
        label="Préstamos vencidos"
        columns={[
          "Préstamo",
          "Plano",
          "Ingeniero",
          "Fecha límite",
          "Días de retraso",
          "Estado",
        ]}
        records={overdueLoans}
        emptyMessage="No hay préstamos vencidos."
        renderRow={(loan) => (
          <tr key={loan.id}>
            <td>
              <strong>#{loan.id}</strong>
            </td>

            <td>
              <PlanInformation loan={loan} />
            </td>

            <td>
              {getEngineerName(loan, engineers)}
            </td>

            <td>{formatDate(loan.due_at)}</td>

            <td>
              <strong
                style={{
                  color: SEMANTIC_COLORS.danger,
                }}
              >
                {getDelayDays(loan, currentTime)}
              </strong>
            </td>

            <td>
              <StatusIndicator
                status="Vencido"
                variant="danger"
              />
            </td>
          </tr>
        )}
      />
    </section>
  );
}

// =====================================================
// UPCOMING LOAN DEADLINES
// =====================================================

function UpcomingDeadlines({
  loans,
  engineers,
  currentTime,
  onNavigate,
}) {
  const upcomingLoans = [...loans].sort(
    sortByDeadline
  );

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Próximos vencimientos"
        description={`Préstamos que vencen durante las próximas ${UPCOMING_DEADLINE_HOURS} horas.`}
        actionLabel="Consultar préstamos"
        onAction={() => onNavigate("loans")}
      />

      <DataTable
        label="Próximos vencimientos"
        columns={[
          "Préstamo",
          "Plano",
          "Ingeniero",
          "Vencimiento",
          "Tiempo restante",
        ]}
        records={upcomingLoans}
        emptyMessage="No hay vencimientos próximos."
        renderRow={(loan) => {
          const remainingHours =
            getRemainingHours(
              loan,
              currentTime
            );

          return (
            <tr key={loan.id}>
              <td>#{loan.id}</td>

              <td>
                <PlanInformation loan={loan} />
              </td>

              <td>
                {getEngineerName(loan, engineers)}
              </td>

              <td>{formatDate(loan.due_at)}</td>

              <td>
                <StatusIndicator
                  status={
                    remainingHours === null
                      ? "Sin fecha"
                      : remainingHours === 0
                        ? "Vence ahora"
                        : `${remainingHours} h`
                  }
                  variant={
                    remainingHours !== null &&
                    remainingHours <= 12
                      ? "danger"
                      : "warning"
                  }
                />
              </td>
            </tr>
          );
        }}
      />
    </section>
  );
}

// =====================================================
// UNKNOWN DEADLINES COMPONENT
// =====================================================

function UnknownDeadlines({
  loans,
  engineers,
  onNavigate,
}) {
  if (loans.length === 0) {
    return null;
  }

  return (
    <section
      className="pa-panel"
      style={{
        borderLeft: "4px solid #b45309",
      }}
    >
      <SectionHeader
        title="Préstamos con fechas sin verificar"
        description="Registros que requieren revisión de sus fechas de vencimiento."
        actionLabel="Consultar préstamos"
        onAction={() => onNavigate("loans")}
      />

      <DataTable
        label="Préstamos con fechas sin verificar"
        columns={[
          "Préstamo",
          "Plano",
          "Ingeniero",
          "Fecha de préstamo",
          "Estado",
        ]}
        records={loans}
        emptyMessage="No hay registros pendientes de revisión."
        renderRow={(loan) => (
          <tr key={loan.id}>
            <td>#{loan.id}</td>

            <td>
              <PlanInformation loan={loan} />
            </td>

            <td>
              {getEngineerName(loan, engineers)}
            </td>

            <td>{formatDate(loan.loaned_at)}</td>

            <td>
              <StatusIndicator
                status="Fecha sin verificar"
                variant="warning"
              />
            </td>
          </tr>
        )}
      />
    </section>
  );
}

// =====================================================
// RECENT LOANS COMPONENT
// =====================================================

function RecentLoans({
  loans,
  engineers,
  currentTime,
  onNavigate,
}) {
  const recentLoans = [...loans].sort(
    sortByLoanDate
  );

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Préstamos recientes"
        description="Últimas entregas registradas en el sistema."
        actionLabel="Ver todos"
        onAction={() => onNavigate("loans")}
      />

      <DataTable
        label="Préstamos recientes"
        columns={[
          "Préstamo",
          "Plano",
          "Ingeniero",
          "Fecha de préstamo",
          "Estado",
        ]}
        records={recentLoans}
        emptyMessage="No hay préstamos registrados."
        renderRow={(loan) => (
          <tr key={loan.id}>
            <td>#{loan.id}</td>

            <td>
              <PlanInformation loan={loan} />
            </td>

            <td>
              {getEngineerName(loan, engineers)}
            </td>

            <td>{formatDate(loan.loaned_at)}</td>

            <td>
              <StatusIndicator
                status={getLoanStatus(
                  loan,
                  currentTime
                )}
              />
            </td>
          </tr>
        )}
      />
    </section>
  );
}

// =====================================================
// RECENT RETURNS COMPONENT
// =====================================================

function RecentReturns({
  loans,
  engineers,
  onNavigate,
}) {
  const recentReturns = loans
    .filter(isReturned)
    .sort(sortByReturnDate);

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Devoluciones recientes"
        description="Últimos documentos recibidos en la planoteca."
        actionLabel="Ver historial"
        onAction={() => onNavigate("returns")}
      />

      <DataTable
        label="Devoluciones recientes"
        columns={[
          "Préstamo",
          "Plano",
          "Ingeniero",
          "Fecha de devolución",
          "Cumplimiento",
        ]}
        records={recentReturns}
        emptyMessage="No hay devoluciones registradas."
        renderRow={(loan) => (
          <tr key={loan.id}>
            <td>#{loan.id}</td>

            <td>
              <PlanInformation loan={loan} />
            </td>

            <td>
              {getEngineerName(loan, engineers)}
            </td>

            <td>
              {formatDate(getReturnDate(loan))}
            </td>

            <td>
              <StatusIndicator
                status={getReturnCompliance(loan)}
              />
            </td>
          </tr>
        )}
      />
    </section>
  );
}

// =====================================================
// ENGINEER CAPACITY HELPERS
// =====================================================

function calculateEngineerCapacity(
  engineers,
  loans,
  currentTime
) {
  const pendingByEngineer = new Map();

  loans.forEach((loan) => {
    if (isReturned(loan)) {
      return;
    }

    const engineerId = String(
      loan.engineer_id
    );

    const records =
      pendingByEngineer.get(engineerId) || [];

    records.push(loan);

    pendingByEngineer.set(
      engineerId,
      records
    );
  });

  return engineers
    .filter(isActiveRecord)
    .map((engineer) => {
      const pendingLoans =
        pendingByEngineer.get(
          String(engineer.id)
        ) || [];

      const overdueLoans = pendingLoans.filter(
        (loan) =>
          isOverdue(loan, currentTime)
      ).length;

      const unknownLoans = pendingLoans.filter(
        hasUnknownDeadline
      ).length;

      const availableCapacity = Math.max(
        0,
        MAX_ACTIVE_LOANS -
          pendingLoans.length
      );

      return {
        ...engineer,
        pendingLoans: pendingLoans.length,
        overdueLoans,
        unknownLoans,
        availableCapacity,
        restricted:
          overdueLoans > 0 ||
          availableCapacity === 0,
        requiresReview: unknownLoans > 0,
      };
    });
}

function getRestrictionReason(engineer) {
  const reasons = [];

  if (engineer.overdueLoans > 0) {
    reasons.push("Préstamos vencidos");
  }

  if (engineer.availableCapacity === 0) {
    reasons.push("Límite alcanzado");
  }

  if (engineer.unknownLoans > 0) {
    reasons.push("Fechas sin verificar");
  }

  return reasons.length > 0
    ? reasons.join(" · ")
    : "Habilitado";
}

// =====================================================
// ENGINEER CAPACITY COMPONENT
// =====================================================

function EngineerCapacity({
  engineers,
  loans,
  currentTime,
  onNavigate,
}) {
  const capacityRecords =
    calculateEngineerCapacity(
      engineers,
      loans,
      currentTime
    );

  const restrictedEngineers = capacityRecords
    .filter(
      (engineer) =>
        engineer.restricted ||
        engineer.requiresReview
    )
    .sort(
      (first, second) =>
        second.overdueLoans -
          first.overdueLoans ||
        second.pendingLoans -
          first.pendingLoans
    );

  const eligibleEngineers = capacityRecords.filter(
    (engineer) =>
      !engineer.restricted &&
      !engineer.requiresReview
  );

  const availableCapacity =
    eligibleEngineers.reduce(
      (total, engineer) =>
        total + engineer.availableCapacity,
      0
    );

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Capacidad de préstamo por ingeniero"
        description="Control de cupos, restricciones y registros pendientes de revisión."
        actionLabel="Gestionar ingenieros"
        onAction={() => onNavigate("engineers")}
      />

      <div
        className="pa-category-grid"
        style={{
          marginBottom: "20px",
        }}
      >
        <StatCard
          title="Ingenieros habilitados"
          value={eligibleEngineers.length}
          description="Sin restricciones detectadas"
          icon="✓"
          variant="success"
        />

        <StatCard
          title="Ingenieros por revisar"
          value={restrictedEngineers.length}
          description="Restricciones o fechas sin verificar"
          icon="!"
          variant={
            restrictedEngineers.length > 0
              ? "warning"
              : "success"
          }
        />

        <StatCard
          title="Cupos disponibles"
          value={availableCapacity}
          description="Capacidad estimada de ingenieros habilitados"
          icon="⇄"
          variant="operator"
        />
      </div>

      <DataTable
        label="Ingenieros con restricciones"
        columns={[
          "Código",
          "Ingeniero",
          "Pendientes",
          "Vencidos",
          "Sin verificar",
          "Motivo",
        ]}
        records={restrictedEngineers}
        emptyMessage="No hay ingenieros activos con restricciones detectadas."
        renderRow={(engineer) => (
          <tr key={engineer.id}>
            <td>{engineer.employee_code}</td>

            <td>
              <strong>{engineer.full_name}</strong>
            </td>

            <td>
              {engineer.pendingLoans}
              {" / "}
              {MAX_ACTIVE_LOANS}
            </td>

            <td>
              <strong
                style={{
                  color:
                    engineer.overdueLoans > 0
                      ? SEMANTIC_COLORS.danger
                      : SEMANTIC_COLORS.success,
                }}
              >
                {engineer.overdueLoans}
              </strong>
            </td>

            <td>{engineer.unknownLoans}</td>

            <td>
              <StatusIndicator
                status={getRestrictionReason(
                  engineer
                )}
                variant={
                  engineer.overdueLoans > 0
                    ? "danger"
                    : "warning"
                }
              />
            </td>
          </tr>
        )}
      />

      <small
        style={{
          display: "block",
          marginTop: "16px",
          color: "#64748b",
        }}
      >
        La capacidad es informativa. El servidor
        verifica las reglas de negocio antes de
        autorizar cada préstamo.
      </small>
    </section>
  );
}

// =====================================================
// INVENTORY QUICK SEARCH
// =====================================================

function InventorySearch({
  plans,
  categories,
  onNavigate,
}) {
  const [search, setSearch] = useState("");

  const [categoryId, setCategoryId] =
    useState("");

  const [visibleLimit, setVisibleLimit] =
    useState(RECENT_RECORDS_LIMIT);

  const searchTerm = normalizeText(search);

  const availableInventory = plans.filter(
    (plan) =>
      isActiveRecord(plan) &&
      getNumber(plan.available_units) > 0
  );

  const availablePlans = availableInventory
    .filter((plan) => {
      const searchableText = normalizeText(
        [
          plan.code,
          plan.title,
          plan.description,
          getCategoryName(plan, categories),
        ].join(" ")
      );

      const matchesSearch =
        !searchTerm ||
        searchableText.includes(searchTerm);

      const matchesCategory =
        !categoryId ||
        String(plan.category_id) === categoryId;

      return matchesSearch && matchesCategory;
    })
    .sort((first, second) =>
      String(first.code ?? "").localeCompare(
        String(second.code ?? ""),
        "es",
        {
          numeric: true,
          sensitivity: "base",
        }
      )
    );

  function handleSearch(value) {
    setSearch(value);
    setVisibleLimit(RECENT_RECORDS_LIMIT);
  }

  function handleCategory(event) {
    setCategoryId(event.target.value);
    setVisibleLimit(RECENT_RECORDS_LIMIT);
  }

  function clearFilters() {
    setSearch("");
    setCategoryId("");
    setVisibleLimit(RECENT_RECORDS_LIMIT);
  }

  const filteredUnits = availablePlans.reduce(
    (total, plan) =>
      total + getNumber(plan.available_units),
    0
  );

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Consulta rápida de disponibilidad"
        description="Encuentra documentos habilitados para nuevos préstamos."
        actionLabel="Abrir catálogo"
        onAction={() => onNavigate("catalog")}
      />

      <div
        className="pa-category-grid"
        style={{
          marginBottom: "20px",
        }}
      >
        <StatCard
          title="Planos encontrados"
          value={availablePlans.length}
          description="Referencias que coinciden con los filtros"
          icon="▤"
          variant="info"
        />

        <StatCard
          title="Unidades disponibles"
          value={filteredUnits}
          description="Existencias de los resultados encontrados"
          icon="✓"
          variant="success"
        />
      </div>

      <div
        className="pa-catalog__filters"
        style={{
          alignItems: "end",
        }}
      >
        <SearchInput
          name="operator-inventory-search"
          label="Buscar planos"
          value={search}
          onChange={handleSearch}
          placeholder="Código, nombre o categoría..."
          helperText="Busca documentos disponibles."
          resultCount={availablePlans.length}
          totalCount={availableInventory.length}
          clearable
        />

        <label>
          Categoría

          <select
            aria-label="Filtrar por categoría"
            value={categoryId}
            onChange={handleCategory}
          >
            <option value="">
              Todas las categorías
            </option>

            {categories.map((category) => (
              <option
                key={category.id}
                value={category.id}
              >
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={clearFilters}
          disabled={!search && !categoryId}
        >
          Limpiar filtros
        </button>
      </div>

      <DataTable
        label="Inventario disponible"
        columns={[
          "Código",
          "Plano",
          "Categoría",
          "Disponibles",
          "Estado",
        ]}
        records={availablePlans}
        limit={visibleLimit}
        emptyMessage="No se encontraron planos disponibles con los filtros seleccionados."
        renderRow={(plan) => (
          <tr key={plan.id}>
            <td>
              <strong>{plan.code}</strong>
            </td>

            <td>{plan.title}</td>

            <td>
              {getCategoryName(plan, categories)}
            </td>

            <td>
              <strong
                style={{
                  color: SEMANTIC_COLORS.success,
                }}
              >
                {formatNumber(plan.available_units)}
              </strong>
            </td>

            <td>
              <StatusIndicator
                status="Disponible"
                variant="success"
              />
            </td>
          </tr>
        )}
      />

      {availablePlans.length > visibleLimit && (
        <button
          type="button"
          className="pa-secondary-button"
          style={{
            marginTop: "16px",
          }}
          onClick={() =>
            setVisibleLimit(
              (current) => current + 5
            )
          }
        >
          Mostrar más resultados
        </button>
      )}
    </section>
  );
}

// =====================================================
// OPERATIONAL COMPLIANCE COMPONENT
// =====================================================

function OperationalCompliance({ loans }) {
  const returnedLoans = loans.filter(
    isReturned
  );

  const onTimeReturns = returnedLoans.filter(
    (loan) =>
      getReturnCompliance(loan) === "A tiempo"
  ).length;

  const lateReturns = returnedLoans.filter(
    (loan) =>
      getReturnCompliance(loan) ===
      "Fuera de plazo"
  ).length;

  const verifiedReturns =
    onTimeReturns + lateReturns;

  const unknownReturns =
    returnedLoans.length - verifiedReturns;

  const percentage =
    verifiedReturns > 0
      ? Number(
          (
            (onTimeReturns / verifiedReturns) *
            100
          ).toFixed(1)
        )
      : null;

  const variant =
    getPercentageVariant(percentage);

  const color = SEMANTIC_COLORS[variant];

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Cumplimiento de devoluciones"
        description="Indicador histórico de puntualidad en la entrega de planos."
      />

      {percentage === null ? (
        <p>
          No hay devoluciones con fechas verificables
          para calcular el indicador.
        </p>
      ) : (
        <div
          className="pa-operator-compliance"
          style={{
            padding: "24px",
            borderRadius: "12px",
            backgroundColor: "#f8fafc",
            borderLeft: `4px solid ${color}`,
            marginBottom: "20px",
          }}
        >
          <strong
            style={{
              display: "block",
              fontSize: "40px",
              fontWeight: 700,
              color,
            }}
          >
            {formatNumber(percentage)}%
          </strong>

          <p>
            Devoluciones realizadas a tiempo.
          </p>

          <progress
            value={percentage}
            max={100}
            aria-label="Cumplimiento de devoluciones"
            style={{
              width: "100%",
              height: "18px",
              accentColor: color,
              marginTop: "12px",
            }}
          />

          <small
            style={{
              display: "block",
              marginTop: "10px",
              color: "#64748b",
            }}
          >
            {onTimeReturns} de {verifiedReturns}{" "}
            devoluciones verificadas se realizaron
            dentro del plazo.
          </small>
        </div>
      )}

      <div className="pa-category-grid">
        <StatCard
          title="A tiempo"
          value={onTimeReturns}
          description="Entregas dentro del plazo"
          icon="✓"
          variant="success"
        />

        <StatCard
          title="Fuera de plazo"
          value={lateReturns}
          description="Entregas tardías"
          icon="!"
          variant={
            lateReturns > 0
              ? "danger"
              : "success"
          }
        />

        <StatCard
          title="Sin fecha verificable"
          value={unknownReturns}
          description="Registros excluidos del cálculo"
          icon="?"
          variant={
            unknownReturns > 0
              ? "warning"
              : "neutral"
          }
        />
      </div>

      {unknownReturns > 0 && (
        <small
          style={{
            display: "block",
            marginTop: "16px",
            color: SEMANTIC_COLORS.warning,
          }}
        >
          {unknownReturns} devoluciones fueron
          excluidas del cálculo por falta de fechas
          verificables.
        </small>
      )}
    </section>
  );
}

// =====================================================
// BUSINESS RULES COMPONENT
// =====================================================

function BusinessRules() {
  return (
    <section className="pa-panel">
      <SectionHeader
        title="Reglas operativas"
        description="Condiciones para garantizar el control del inventario documental."
      />

      <div
        style={{
          display: "grid",
          gap: "12px",
        }}
      >
        {BUSINESS_RULES.map((rule, index) => (
          <div
            key={rule}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "12px",
              padding: "14px",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "28px",
                height: "28px",
                flexShrink: 0,
                borderRadius: "50%",
                backgroundColor: "#ccfbf1",
                color: "#0f766e",
                fontWeight: 700,
              }}
            >
              {index + 1}
            </span>

            <p
              style={{
                margin: 0,
                lineHeight: 1.6,
              }}
            >
              {rule}
            </p>
          </div>
        ))}
      </div>

      <small
        style={{
          display: "block",
          marginTop: "16px",
          color: "#64748b",
        }}
      >
        Las reglas de negocio son verificadas por
        el servidor antes de registrar cualquier
        operación.
      </small>
    </section>
  );
}

// =====================================================
// DASHBOARD INDICATORS
// =====================================================

function DashboardIndicators({
  statistics,
  refreshing,
}) {
  const {
    todayLoans,
    todayReturns,
    pendingLoans,
    overdueLoans,
    upcomingLoans,
    unknownLoans,
    availablePlans,
    availableUnits,
    activeEngineers,
  } = statistics;

  const indicators = [
    {
      title: "Préstamos de hoy",
      value: todayLoans.length,
      description: "Entregas registradas durante el día",
      icon: "⇄",
      variant: "info",
    },
    {
      title: "Devoluciones de hoy",
      value: todayReturns.length,
      description: "Documentos recibidos durante el día",
      icon: "↶",
      variant: "success",
    },
    {
      title: "Préstamos pendientes",
      value: pendingLoans.length,
      description: "Documentos pendientes de devolución",
      icon: "▤",
      variant:
        pendingLoans.length > 0
          ? "warning"
          : "success",
    },
    {
      title: "Préstamos vencidos",
      value: overdueLoans.length,
      description:
        overdueLoans.length > 0
          ? "Requieren atención prioritaria"
          : unknownLoans.length > 0
            ? "Existen fechas sin verificar"
            : "No hay préstamos vencidos",
      icon: "!",
      variant:
        overdueLoans.length > 0
          ? "danger"
          : unknownLoans.length > 0
            ? "warning"
            : "success",
    },
    {
      title: "Próximos vencimientos",
      value: upcomingLoans.length,
      description: "Durante las próximas 48 horas",
      icon: "◷",
      variant:
        upcomingLoans.length > 0
          ? "warning"
          : "neutral",
    },
    {
      title: "Planos disponibles",
      value: availablePlans.length,
      description: "Referencias habilitadas con existencias",
      icon: "▣",
      variant:
        availablePlans.length > 0
          ? "operator"
          : "warning",
    },
    {
      title: "Unidades disponibles",
      value: availableUnits,
      description: "Existencias para nuevos préstamos",
      icon: "✓",
      variant:
        availableUnits > 0
          ? "success"
          : "warning",
    },
    {
      title: "Ingenieros activos",
      value: activeEngineers.length,
      description: "Ingenieros habilitados",
      icon: "♙",
      variant: "info",
    },
  ];

  if (unknownLoans.length > 0) {
    indicators.push({
      title: "Fechas sin verificar",
      value: unknownLoans.length,
      description: "Préstamos pendientes de revisión",
      icon: "?",
      variant: "warning",
    });
  }

  return (
    <section
      className="pa-stats-grid"
      aria-label="Indicadores operativos"
      aria-busy={refreshing}
    >
      {indicators.map((indicator) => (
        <StatCard
          key={indicator.title}
          title={indicator.title}
          value={indicator.value}
          description={indicator.description}
          icon={indicator.icon}
          variant={indicator.variant}
          loading={refreshing}
        />
      ))}
    </section>
  );
}

// =====================================================
// MAIN OPERATOR DASHBOARD
// =====================================================

export default function OperatorDashboard({
  user,
  data = {},
  onNavigate,
  onRefresh,
}) {
  // Application data.

  const plans = getRecords(data?.plans);

  const categories = getRecords(
    data?.categories
  );

  const engineers = getRecords(
    data?.engineers
  );

  const loans = getRecords(data?.loans);

  // Dashboard state.

  const [currentTime, setCurrentTime] =
    useState(() => Date.now());

  const [refreshing, setRefreshing] =
    useState(false);

  const [lastUpdated, setLastUpdated] =
    useState(null);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const refreshRef = useRef(false);

  // Role validation.

  const authorized =
    user?.role === "operator";

  const canNavigate =
    authorized &&
    typeof onNavigate === "function";

  const canRefresh =
    authorized &&
    typeof onRefresh === "function";

  // Automatic deadline calculation.

  useEffect(() => {
    if (!authorized) {
      return;
    }

    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, REFRESH_INTERVAL);

    return () => {
      window.clearInterval(interval);
    };
  }, [authorized]);

  // Navigation handler.

  function navigateTo(page) {
    if (!canNavigate) {
      return;
    }

    const allowedPages = [
      "dashboard",
      "catalog",
      "categories",
      "engineers",
      "loans",
      "returns",
      "reports",
      "profile",
    ];

    if (!allowedPages.includes(page)) {
      return;
    }

    onNavigate(page);
  }

  // Refresh dashboard data.

  async function refreshDashboard() {
    if (
      !canRefresh ||
      refreshRef.current
    ) {
      return;
    }

    refreshRef.current = true;

    setRefreshing(true);
    setError("");
    setSuccess("");

    try {
      await onRefresh();

      const updatedAt = Date.now();

      setCurrentTime(updatedAt);
      setLastUpdated(updatedAt);

      setSuccess(
        "La información se actualizó correctamente."
      );
    } catch (err) {
      setError(
        err?.message ||
          "No fue posible actualizar la información."
      );
    } finally {
      refreshRef.current = false;
      setRefreshing(false);
    }
  }

  // Access restriction.

  if (!authorized) {
    return (
      <section className="pa-panel">
        <ErrorMessage
          title="Acceso restringido"
          message="Esta vista está reservada para el perfil de planotecario."
          variant="warning"
        />
      </section>
    );
  }

  // Calculate operational statistics.

  const statistics = calculateStatistics(
    plans,
    engineers,
    loans,
    currentTime
  );

  // Dashboard interface.

  return (
    <div className="pa-operator-dashboard pa-catalog">

      {/* Welcome section */}

      <section className="pa-welcome">
        <div>
          <span>CENTRO DE OPERACIONES</span>

          <h2>
            Bienvenido,{" "}
            {user.name ||
              user.email ||
              "Planotecario"}
          </h2>

          <p>
            Gestiona los préstamos, las devoluciones
            y la disponibilidad documental desde
            tu panel operativo.
          </p>

          <small>
            {formatLongDate(currentTime)}
          </small>
        </div>

        <button
          type="button"
          onClick={() => navigateTo("loans")}
          disabled={!canNavigate}
        >
          Gestionar préstamos →
        </button>
      </section>

      {/* Operational heading */}

      <SectionHeader
        title="Resumen operativo"
        description="Indicadores actuales de la planoteca."
        actionLabel={
          refreshing
            ? "Actualizando..."
            : "Actualizar información"
        }
        onAction={refreshDashboard}
        disabled={refreshing || !canRefresh}
      />

      {/* Last successful manual update */}

      {lastUpdated !== null && (
        <small
          style={{
            color: "#64748b",
          }}
        >
          Última actualización manual:{" "}
          {formatDate(lastUpdated)}
        </small>
      )}

      {/* System notifications */}

      {error && (
        <ErrorMessage
          title="Error de actualización"
          message={error}
          variant="error"
          onRetry={refreshDashboard}
          onDismiss={() => setError("")}
          loading={refreshing}
          disabled={!canRefresh}
        />
      )}

      {success && (
        <ErrorMessage
          title="Información actualizada"
          message={success}
          variant="success"
          onDismiss={() => setSuccess("")}
        />
      )}

      {/* Operational indicators */}

      <DashboardIndicators
        statistics={statistics}
        refreshing={refreshing}
      />

      {/* Priority operational alerts */}

      <PriorityAlert
        overdueCount={
          statistics.overdueLoans.length
        }
        unknownCount={
          statistics.unknownLoans.length
        }
        onNavigate={navigateTo}
      />

      {/* Quick actions */}

      <QuickActions
        onNavigate={navigateTo}
        disabled={!canNavigate}
      />

      {/* Overdue loans */}

      <OverdueLoans
        loans={statistics.overdueLoans}
        engineers={engineers}
        currentTime={currentTime}
        onNavigate={navigateTo}
      />

      {/* Upcoming deadlines */}

      <UpcomingDeadlines
        loans={statistics.upcomingLoans}
        engineers={engineers}
        currentTime={currentTime}
        onNavigate={navigateTo}
      />

      {/* Unknown deadlines */}

      <UnknownDeadlines
        loans={statistics.unknownLoans}
        engineers={engineers}
        onNavigate={navigateTo}
      />

      {/* Inventory availability */}

      <InventorySearch
        plans={plans}
        categories={categories}
        onNavigate={navigateTo}
      />

      {/* Engineer restrictions */}

      <EngineerCapacity
        engineers={engineers}
        loans={loans}
        currentTime={currentTime}
        onNavigate={navigateTo}
      />

      {/* Recent loans */}

      <RecentLoans
        loans={loans}
        engineers={engineers}
        currentTime={currentTime}
        onNavigate={navigateTo}
      />

      {/* Recent returns */}

      <RecentReturns
        loans={loans}
        engineers={engineers}
        onNavigate={navigateTo}
      />

      {/* Compliance indicator */}

      <OperationalCompliance
        loans={loans}
      />

      {/* Business rules */}

      <BusinessRules />

    </div>
  );
}