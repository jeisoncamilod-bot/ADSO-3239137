import { useEffect, useState } from "react";

import StatCard from "../ui/StatCard";

// =====================================================
// PLANS ARCHIVE
// OPERATOR DASHBOARD CONFIGURATION
// =====================================================

const TIME_ZONE = "America/Bogota";
const REFRESH_INTERVAL = 30000;
const MAX_ACTIVE_LOANS = 3;
const RECENT_RECORDS_LIMIT = 5;
const DAY_IN_MILLISECONDS = 86400000;
const HOUR_IN_MILLISECONDS = 3600000;

const DATE_FORMATTER = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: TIME_ZONE,
});

const CURRENT_DATE_FORMATTER = new Intl.DateTimeFormat(
  "es-CO",
  {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: TIME_ZONE,
  }
);

const DATE_KEY_FORMATTER = new Intl.DateTimeFormat(
  "en-CA",
  {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIME_ZONE,
  }
);

const NUMBER_FORMATTER = new Intl.NumberFormat(
  "es-CO",
  {
    maximumFractionDigits: 1,
  }
);

const SEMANTIC_COLORS = {
  success: "#15803d",
  warning: "#b45309",
  danger: "#b91c1c",
  info: "#0369a1",
  neutral: "#475569",
  operator: "#0f766e",
};

const QUICK_ACTIONS = [
  {
    id: "loans",
    icon: "⇄",
    title: "Gestionar préstamos",
    description:
      "Gestiona la entrega de planos a los ingenieros.",
    variant: "info",
  },
  {
    id: "returns",
    icon: "↶",
    title: "Gestionar devoluciones",
    description:
      "Recibe los planos y actualiza su disponibilidad.",
    variant: "success",
  },
  {
    id: "engineers",
    icon: "♙",
    title: "Gestionar ingenieros",
    description:
      "Consulta y actualiza los registros de ingenieros.",
    variant: "operator",
  },
  {
    id: "catalog",
    icon: "▤",
    title: "Consultar inventario",
    description:
      "Verifica los planos disponibles para préstamo.",
    variant: "info",
  },
  {
    id: "reports",
    icon: "▥",
    title: "Consultar reportes",
    description:
      "Revisa los indicadores de gestión operativa.",
    variant: "neutral",
  },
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

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getTimestamp(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp)
    ? timestamp
    : null;
}

function formatDate(value) {
  const timestamp = getTimestamp(value);

  return timestamp === null
    ? "—"
    : DATE_FORMATTER.format(new Date(timestamp));
}

function getDateKey(value) {
  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "";
  }

  const parts = DATE_KEY_FORMATTER.formatToParts(
    new Date(timestamp)
  );

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

function formatCurrentDate(currentTime) {
  return CURRENT_DATE_FORMATTER.format(
    new Date(currentTime)
  );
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
    loan.loan_return ||
      loan.loanReturn ||
      loan.returned_at ||
      loan.return
  );
}

function getReturnDate(loan) {
  return (
    loan.loan_return?.returned_at ||
    loan.loanReturn?.returned_at ||
    loan.returned_at ||
    loan.return?.returned_at ||
    null
  );
}

function isOverdue(loan, currentTime) {
  const dueDate = getTimestamp(loan.due_at);

  return (
    !isReturned(loan) &&
    dueDate !== null &&
    dueDate < currentTime
  );
}

function isUpcoming(loan, currentTime) {
  const dueDate = getTimestamp(loan.due_at);

  return (
    !isReturned(loan) &&
    dueDate !== null &&
    dueDate >= currentTime &&
    dueDate <=
      currentTime + 2 * DAY_IN_MILLISECONDS
  );
}

function getDelayDays(loan, currentTime) {
  const dueDate = getTimestamp(loan.due_at);

  if (
    dueDate === null ||
    !isOverdue(loan, currentTime)
  ) {
    return 0;
  }

  return Math.ceil(
    (currentTime - dueDate) /
      DAY_IN_MILLISECONDS
  );
}

function getRemainingHours(loan, currentTime) {
  const dueDate = getTimestamp(loan.due_at);

  if (dueDate === null) {
    return null;
  }

  return Math.max(
    0,
    Math.ceil(
      (dueDate - currentTime) /
        HOUR_IN_MILLISECONDS
    )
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
  const returnedAt = getTimestamp(
    getReturnDate(loan)
  );

  const dueAt = getTimestamp(loan.due_at);

  if (
    returnedAt === null ||
    dueAt === null
  ) {
    return "Sin fecha verificable";
  }

  return returnedAt <= dueAt
    ? "A tiempo"
    : "Fuera de plazo";
}

function getLoanStatus(loan, currentTime) {
  if (isReturned(loan)) {
    return "Devuelto";
  }

  if (getTimestamp(loan.due_at) === null) {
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

  const colors = {
    success: {
      text: "#15803d",
      background: "#dcfce7",
    },
    warning: {
      text: "#b45309",
      background: "#fef3c7",
    },
    danger: {
      text: "#b91c1c",
      background: "#fee2e2",
    },
    info: {
      text: "#0369a1",
      background: "#e0f2fe",
    },
    neutral: {
      text: "#475569",
      background: "#f1f5f9",
    },
    operator: {
      text: "#0f766e",
      background: "#ccfbf1",
    },
  };

  const color =
    colors[selectedVariant] ||
    colors.neutral;

  return (
    <span
      className="pa-catalog__status"
      style={{
        color: color.text,
        backgroundColor: color.background,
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
          backgroundColor: color.text,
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
      <strong>
        {getPlanCode(loan)}
      </strong>

      <div
        style={{
          marginTop: "4px",
          color: "#64748b",
        }}
      >
        <small>
          {getPlanTitle(loan)}
        </small>
      </div>
    </div>
  );
}

// =====================================================
// OPERATIONAL QUICK ACTIONS
// =====================================================

function QuickActions({ onNavigate }) {
  return (
    <section className="pa-panel">
      <SectionHeader
        title="Acciones rápidas"
        description="Accede a las operaciones principales de la planoteca."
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
              style={{
                borderTop: `3px solid ${color}`,
                textAlign: "left",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  color,
                  fontSize: "24px",
                }}
              >
                {action.icon}
              </span>

              <div>
                <strong>
                  {action.title}
                </strong>

                <p>
                  {action.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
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
  const overdueLoans = loans
    .filter(
      (loan) => isOverdue(loan, currentTime)
    )
    .sort(
      (first, second) =>
        getTimestamp(first.due_at) -
        getTimestamp(second.due_at)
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
              {getEngineerName(
                loan,
                engineers
              )}
            </td>

            <td>
              {formatDate(loan.due_at)}
            </td>

            <td>
              <strong
                style={{
                  color: SEMANTIC_COLORS.danger,
                }}
              >
                {getDelayDays(
                  loan,
                  currentTime
                )}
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
  const upcomingLoans = loans
    .filter(
      (loan) => isUpcoming(loan, currentTime)
    )
    .sort(
      (first, second) =>
        getTimestamp(first.due_at) -
        getTimestamp(second.due_at)
    );

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Próximos vencimientos"
        description="Préstamos que vencen durante las próximas 48 horas."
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
                {getEngineerName(
                  loan,
                  engineers
                )}
              </td>

              <td>
                {formatDate(loan.due_at)}
              </td>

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
// RECENT LOANS COMPONENT
// =====================================================

function RecentLoans({
  loans,
  engineers,
  currentTime,
  onNavigate,
}) {
  const recentLoans = [...loans].sort(
    (first, second) =>
      (getTimestamp(second.loaned_at) ?? 0) -
      (getTimestamp(first.loaned_at) ?? 0)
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
              {getEngineerName(
                loan,
                engineers
              )}
            </td>

            <td>
              {formatDate(loan.loaned_at)}
            </td>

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
    .sort(
      (first, second) =>
        (
          getTimestamp(
            getReturnDate(second)
          ) ?? 0
        ) -
        (
          getTimestamp(
            getReturnDate(first)
          ) ?? 0
        )
    );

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
              {getEngineerName(
                loan,
                engineers
              )}
            </td>

            <td>
              {formatDate(
                getReturnDate(loan)
              )}
            </td>

            <td>
              <StatusIndicator
                status={getReturnCompliance(
                  loan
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
// ENGINEER LOAN CAPACITY
// =====================================================

function EngineerCapacity({
  engineers,
  loans,
  currentTime,
  onNavigate,
}) {
  const activeEngineers = engineers.filter(
    (engineer) => engineer.is_active
  );

  // Group pending loans by engineer to avoid
  // repeatedly scanning the entire loan collection.

  const pendingByEngineer = new Map();

  loans.forEach((loan) => {
    if (isReturned(loan)) {
      return;
    }

    const engineerId = String(
      loan.engineer_id
    );

    const records =
      pendingByEngineer.get(engineerId) ||
      [];

    records.push(loan);

    pendingByEngineer.set(
      engineerId,
      records
    );
  });

  const restrictedEngineers = activeEngineers
    .map((engineer) => {
      const pendingLoans =
        pendingByEngineer.get(
          String(engineer.id)
        ) || [];

      const overdueLoans = pendingLoans.filter(
        (loan) =>
          isOverdue(loan, currentTime)
      );

      const availableCapacity = Math.max(
        0,
        MAX_ACTIVE_LOANS -
          pendingLoans.length
      );

      return {
        ...engineer,

        pendingLoans: pendingLoans.length,

        overdueLoans: overdueLoans.length,

        availableCapacity,

        restricted:
          overdueLoans.length > 0 ||
          availableCapacity === 0,
      };
    })
    .filter(
      (engineer) => engineer.restricted
    )
    .sort(
      (first, second) =>
        second.overdueLoans -
          first.overdueLoans ||
        second.pendingLoans -
          first.pendingLoans
    );

  function getRestrictionReason(engineer) {
    if (
      engineer.overdueLoans > 0 &&
      engineer.availableCapacity === 0
    ) {
      return "Vencimientos y límite alcanzado";
    }

    if (engineer.overdueLoans > 0) {
      return "Préstamos vencidos";
    }

    return "Límite alcanzado";
  }

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Ingenieros con restricciones"
        description="Ingenieros activos que alcanzaron el límite de préstamos o tienen documentos vencidos."
        actionLabel="Gestionar ingenieros"
        onAction={() =>
          onNavigate("engineers")
        }
      />

      <DataTable
        label="Ingenieros con restricciones"
        columns={[
          "Código",
          "Ingeniero",
          "Préstamos pendientes",
          "Vencidos",
          "Motivo",
        ]}
        records={restrictedEngineers}
        emptyMessage="No hay ingenieros activos con estas restricciones."
        renderRow={(engineer) => (
          <tr key={engineer.id}>
            <td>
              {engineer.employee_code}
            </td>

            <td>
              <strong>
                {engineer.full_name}
              </strong>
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

  const searchTerm = normalizeText(search);

  const availablePlans = plans
    .filter(
      (plan) =>
        plan.is_active &&
        getNumber(plan.available_units) > 0
    )
    .filter((plan) => {
      const categoryName = getCategoryName(
        plan,
        categories
      );

      const searchableText = normalizeText(
        [
          plan.code,
          plan.title,
          plan.description,
          categoryName,
        ].join(" ")
      );

      const matchesSearch =
        !searchTerm ||
        searchableText.includes(searchTerm);

      const matchesCategory =
        !categoryId ||
        String(plan.category_id) ===
          categoryId;

      return (
        matchesSearch &&
        matchesCategory
      );
    })
    .sort(
      (first, second) =>
        String(first.code).localeCompare(
          String(second.code)
        )
    );

  function clearFilters() {
    setSearch("");
    setCategoryId("");
  }

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Consulta rápida de disponibilidad"
        description="Encuentra documentos habilitados para nuevos préstamos."
        actionLabel="Abrir catálogo"
        onAction={() => onNavigate("catalog")}
      />

      <div className="pa-catalog__filters">
        <input
          type="search"
          aria-label="Buscar planos disponibles"
          placeholder="Buscar código o nombre..."
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

        <select
          aria-label="Filtrar por categoría"
          value={categoryId}
          onChange={(event) =>
            setCategoryId(event.target.value)
          }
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

        <button
          type="button"
          className="pa-secondary-button"
          onClick={clearFilters}
          disabled={
            !search && !categoryId
          }
        >
          Limpiar filtros
        </button>
      </div>

      <p
        role="status"
        style={{
          marginBottom: "12px",
          color: "#64748b",
        }}
      >
        {availablePlans.length} planos
        disponibles encontrados.
      </p>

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
        emptyMessage="No se encontraron planos disponibles con los filtros seleccionados."
        renderRow={(plan) => (
          <tr key={plan.id}>
            <td>
              <strong>
                {plan.code}
              </strong>
            </td>

            <td>
              {plan.title}
            </td>

            <td>
              {getCategoryName(
                plan,
                categories
              )}
            </td>

            <td>
              <strong
                style={{
                  color:
                    SEMANTIC_COLORS.success,
                }}
              >
                {getNumber(
                  plan.available_units
                )}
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
    returnedLoans.length -
    verifiedReturns;

  const percentage =
    verifiedReturns > 0
      ? Number(
          (
            (onTimeReturns /
              verifiedReturns) *
            100
          ).toFixed(1)
        )
      : null;

  const variant =
    getPercentageVariant(percentage);

  const color =
    SEMANTIC_COLORS[variant];

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Cumplimiento de devoluciones"
        description="Indicador histórico de puntualidad en la entrega de planos."
      />

      {percentage === null ? (
        <p>
          No hay devoluciones con fechas
          verificables para calcular el
          indicador.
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
            {NUMBER_FORMATTER.format(
              percentage
            )}
            %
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
            {onTimeReturns} de{" "}
            {verifiedReturns} devoluciones
            verificadas se realizaron dentro
            del plazo.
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
          {unknownReturns} devoluciones
          excluidas del cálculo por falta de
          fechas verificables.
        </small>
      )}
    </section>
  );
}

// =====================================================
// PRIORITY ALERT COMPONENT
// =====================================================

function PriorityAlert({
  overdueCount,
  onNavigate,
}) {
  if (overdueCount === 0) {
    return (
      <section
        className="pa-panel"
        style={{
          borderLeft: "4px solid #15803d",
          backgroundColor: "#f0fdf4",
        }}
      >
        <h2
          style={{
            color: "#15803d",
          }}
        >
          ✓ Sin préstamos vencidos
        </h2>

        <p>
          Actualmente no hay documentos
          pendientes fuera del plazo
          establecido.
        </p>
      </section>
    );
  }

  return (
    <section
      className="pa-panel pa-operator-alert"
      style={{
        borderLeft: "4px solid #b91c1c",
        backgroundColor: "#fef2f2",
      }}
      role="status"
    >
      <h2
        style={{
          color: "#b91c1c",
        }}
      >
        Atención prioritaria
      </h2>

      <p>
        Existen{" "}
        <strong>{overdueCount}</strong>{" "}
        préstamos vencidos que requieren
        seguimiento.
      </p>

      <p>
        Revisa los documentos pendientes antes
        de continuar con nuevas entregas a los
        ingenieros afectados.
      </p>

      <button
        type="button"
        className="pa-primary-button"
        onClick={() => onNavigate("returns")}
        style={{
          backgroundColor: "#b91c1c",
          borderColor: "#b91c1c",
          color: "#ffffff",
        }}
      >
        Revisar devoluciones pendientes
      </button>
    </section>
  );
}

// =====================================================
// BUSINESS RULES COMPONENT
// =====================================================

function BusinessRules() {
  const rules = [
    `Cada ingeniero puede tener un máximo de ${MAX_ACTIVE_LOANS} préstamos pendientes.`,

    "Los préstamos vencidos impiden registrar nuevos préstamos para el ingeniero afectado.",

    "Solo pueden prestarse planos activos con unidades disponibles.",

    "Las devoluciones deben registrarse para actualizar el inventario.",

    "La administración del inventario corresponde al administrador.",
  ];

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
        {rules.map((rule, index) => (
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
        Las reglas de negocio son verificadas
        por el servidor antes de registrar
        cualquier operación.
      </small>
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
  // ===================================================
  // APPLICATION DATA
  // ===================================================

  const plans = getRecords(data?.plans);

  const categories = getRecords(
    data?.categories
  );

  const engineers = getRecords(
    data?.engineers
  );

  const loans = getRecords(data?.loans);

  // ===================================================
  // DASHBOARD STATE
  // ===================================================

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

  // ===================================================
  // ROLE VALIDATION
  // ===================================================

  const authorized =
    user?.role === "operator";

  // ===================================================
  // AUTOMATIC TIME UPDATE
  // ===================================================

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

  // ===================================================
  // INVENTORY STATISTICS
  // ===================================================

  const activePlans = plans.filter(
    (plan) => plan.is_active
  );

  const availablePlans = activePlans.filter(
    (plan) =>
      getNumber(plan.available_units) > 0
  );

  const availableUnits = activePlans.reduce(
    (total, plan) =>
      total +
      getNumber(plan.available_units),
    0
  );

  // ===================================================
  // OPERATIONAL STATISTICS
  // ===================================================

  const today = getDateKey(currentTime);

  const pendingLoans = loans.filter(
    (loan) => !isReturned(loan)
  );

  const overdueLoans = pendingLoans.filter(
    (loan) =>
      isOverdue(loan, currentTime)
  );

  const returnedLoans = loans.filter(
    isReturned
  );

  const todayLoans = loans.filter(
    (loan) =>
      getDateKey(loan.loaned_at) === today
  );

  const todayReturns = returnedLoans.filter(
    (loan) =>
      getDateKey(
        getReturnDate(loan)
      ) === today
  );

  const activeEngineers = engineers.filter(
    (engineer) => engineer.is_active
  );

  const upcomingLoans = pendingLoans.filter(
    (loan) =>
      isUpcoming(loan, currentTime)
  );

  // ===================================================
  // SEMANTIC DASHBOARD INDICATORS
  // ===================================================

  const indicators = [
    {
      title: "Préstamos de hoy",
      value: todayLoans.length,
      description:
        "Entregas registradas durante el día",
      icon: "⇄",
      variant: "info",
    },
    {
      title: "Devoluciones de hoy",
      value: todayReturns.length,
      description:
        "Documentos recibidos durante el día",
      icon: "↶",
      variant: "success",
    },
    {
      title: "Préstamos pendientes",
      value: pendingLoans.length,
      description:
        "Documentos pendientes de devolución",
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
          : "No hay préstamos vencidos",
      icon: "!",
      variant:
        overdueLoans.length > 0
          ? "danger"
          : "success",
    },
    {
      title: "Próximos vencimientos",
      value: upcomingLoans.length,
      description:
        "Durante las próximas 48 horas",
      icon: "◷",
      variant:
        upcomingLoans.length > 0
          ? "warning"
          : "success",
    },
    {
      title: "Planos disponibles",
      value: availablePlans.length,
      description:
        "Referencias habilitadas con existencias",
      icon: "▣",
      variant:
        availablePlans.length > 0
          ? "operator"
          : "warning",
    },
    {
      title: "Unidades disponibles",
      value: availableUnits,
      description:
        "Existencias para nuevos préstamos",
      icon: "✓",
      variant:
        availableUnits > 0
          ? "success"
          : "danger",
    },
    {
      title: "Ingenieros activos",
      value: activeEngineers.length,
      description:
        "Ingenieros habilitados",
      icon: "♙",
      variant: "info",
    },
  ];

  // ===================================================
  // NAVIGATION HANDLER
  // ===================================================

  function navigateTo(page) {
    if (
      !authorized ||
      typeof onNavigate !== "function"
    ) {
      return;
    }

    onNavigate(page);
  }

  // ===================================================
  // REFRESH DASHBOARD DATA
  // ===================================================

  async function refreshDashboard() {
    if (
      !authorized ||
      refreshing ||
      typeof onRefresh !== "function"
    ) {
      return;
    }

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
      setRefreshing(false);
    }
  }

  // ===================================================
  // ACCESS RESTRICTION
  // ===================================================

  if (!authorized) {
    return (
      <section className="pa-panel">
        <h2>Acceso restringido</h2>

        <p>
          Esta vista está reservada para
          el perfil de planotecario.
        </p>
      </section>
    );
  }

  // ===================================================
  // DASHBOARD INTERFACE
  // ===================================================

  return (
    <div className="pa-operator-dashboard pa-catalog">

      {/* Welcome section */}

      <section className="pa-welcome">
        <div>
          <span>
            CENTRO DE OPERACIONES
          </span>

          <h2>
            Bienvenido,{" "}
            {user.name ||
              user.email ||
              "Planotecario"}
          </h2>

          <p>
            Gestiona los préstamos, las
            devoluciones y la disponibilidad
            documental desde tu panel
            operativo.
          </p>

          <small>
            {formatCurrentDate(
              currentTime
            )}
          </small>
        </div>

        <button
          type="button"
          onClick={() =>
            navigateTo("loans")
          }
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
        disabled={
          refreshing ||
          typeof onRefresh !== "function"
        }
      />

      {/* Last successful manual update */}

      {lastUpdated !== null && (
        <small
          style={{
            color: "#64748b",
          }}
        >
          Última actualización:{" "}
          {formatDate(lastUpdated)}
        </small>
      )}

      {/* System messages */}

      {error && (
        <p
          className="pa-create-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {success && (
        <div
          className="pa-success-message"
          role="status"
        >
          ✓ {success}
        </div>
      )}

      {/* Operational indicators */}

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
            description={
              indicator.description
            }
            icon={indicator.icon}
            variant={indicator.variant}
            loading={refreshing}
          />
        ))}
      </section>

      {/* Priority operational alerts */}

      <PriorityAlert
        overdueCount={overdueLoans.length}
        onNavigate={navigateTo}
      />

      {/* Quick actions */}

      <QuickActions
        onNavigate={navigateTo}
      />

      {/* Overdue loans */}

      <OverdueLoans
        loans={loans}
        engineers={engineers}
        currentTime={currentTime}
        onNavigate={navigateTo}
      />

      {/* Upcoming deadlines */}

      <UpcomingDeadlines
        loans={loans}
        engineers={engineers}
        currentTime={currentTime}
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