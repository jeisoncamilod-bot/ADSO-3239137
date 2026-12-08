import { useEffect, useState } from "react";

import Login from "./components/Login";
import PageHeader from "./components/layout/PageHeader";
import NavigationMenu from "./components/navigation/NavigationMenu";

import PlanCatalog from "./components/plans/PlanCatalog";
import Engineers from "./components/engineers/Engineers";
import Loans from "./components/loans/Loans";
import Returns from "./components/returns/Returns";
import Reports from "./components/reports/Reports";
import OperatorDashboard from "./components/dashboard/OperatorDashboard";

import StatCard from "./components/ui/StatCard";
import LoadingState from "./components/ui/LoadingState";
import ErrorMessage from "./components/ui/ErrorMessage";

import {
  apiRequest,
  fetchCollection,
  getToken,
  getCurrentUser,
  logout,
  clearToken,
} from "./services/auth";

// =====================================================
// PLANS ARCHIVE
// APPLICATION CONFIGURATION
// =====================================================

const MENU_ITEMS = [
  {
    id: "dashboard",
    name: "Panel principal",
    icon: "▦",
    private: false,
    variant: "default",
    eyebrow: "Consulta pública",
    description:
      "Consulta la disponibilidad y los indicadores del inventario documental.",
  },
  {
    id: "catalog",
    name: "Catálogo de planos",
    icon: "▤",
    private: false,
    variant: "default",
    eyebrow: "Gestión documental",
    description:
      "Consulta el inventario y la disponibilidad de los planos de ingeniería.",
  },
  {
    id: "categories",
    name: "Categorías",
    icon: "▣",
    private: false,
    variant: "neutral",
    eyebrow: "Clasificación documental",
    description:
      "Consulta las categorías y la distribución del inventario.",
  },
  {
    id: "engineers",
    name: "Ingenieros",
    icon: "♙",
    private: true,
    variant: "operator",
    eyebrow: "Gestión de ingenieros",
    description:
      "Administra los registros y consulta los ingenieros habilitados.",
  },
  {
    id: "loans",
    name: "Préstamos",
    icon: "⇄",
    private: true,
    variant: "warning",
    eyebrow: "Gestión operativa",
    description:
      "Gestiona la entrega de planos, los préstamos pendientes y sus vencimientos.",
  },
  {
    id: "returns",
    name: "Devoluciones",
    icon: "↶",
    private: true,
    variant: "success",
    eyebrow: "Control de devoluciones",
    description:
      "Registra la recepción de documentos y consulta el historial de devoluciones.",
  },
  {
    id: "reports",
    name: "Reportes",
    icon: "▥",
    private: false,
    variant: "info",
    eyebrow: "Análisis de información",
    description:
      "Consulta estadísticas, indicadores y reportes de gestión documental.",
  },
];

const EMPTY_PLAN = {
  code: "",
  title: "",
  description: "",
  category_id: "",
  total_units: 1,
};

const EMPTY_DATA = {
  plans: [],
  categories: [],
  engineers: [],
  loans: [],
  report: [],
};

const ROLE_NAMES = {
  admin: "Administrador",
  operator: "Planotecario",
};

const TIME_ZONE = "America/Bogota";

const REFRESH_INTERVAL = 30000;

const DATE_FORMATTER = new Intl.DateTimeFormat(
  "es-CO",
  {
    dateStyle: "medium",
    timeStyle: "short",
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

// =====================================================
// ROLE AND PERMISSION HELPERS
// =====================================================

function canOperateSystem(user) {
  return (
    user?.role === "admin" ||
    user?.role === "operator"
  );
}

function canAccessPage(item, user) {
  if (!item) {
    return false;
  }

  return (
    !item.private ||
    canOperateSystem(user)
  );
}

function getRoleName(user) {
  if (!user) {
    return "Visitante";
  }

  return ROLE_NAMES[user.role] || "Usuario";
}

function getVisibleMenu(user) {
  return MENU_ITEMS
    .filter((item) =>
      canAccessPage(item, user)
    )
    .map((item) => {
      if (item.id !== "dashboard") {
        return item;
      }

      if (user?.role === "admin") {
        return {
          ...item,
          name: "Panel administrativo",
          variant: "admin",
          eyebrow: "Administración del sistema",
          description:
            "Supervisa el inventario documental, los préstamos, las devoluciones y los indicadores del sistema.",
        };
      }

      if (user?.role === "operator") {
        return {
          ...item,
          name: "Panel operativo",
          variant: "operator",
          eyebrow: "Centro de operaciones",
          description:
            "Gestiona los préstamos, las devoluciones y la disponibilidad de los documentos.",
        };
      }

      return item;
    });
}

// =====================================================
// GENERAL DATA HELPERS
// =====================================================

function getRecords(value) {
  return Array.isArray(value)
    ? value
    : [];
}

function getNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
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
    : DATE_FORMATTER.format(
        new Date(timestamp)
      );
}

function getDateKey(value) {
  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "";
  }

  const parts =
    DATE_KEY_FORMATTER.formatToParts(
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
  const dueDate = getTimestamp(
    loan.due_at
  );

  return (
    !isReturned(loan) &&
    dueDate !== null &&
    dueDate < currentTime
  );
}

function getLoanStatus(
  loan,
  currentTime
) {
  if (isReturned(loan)) {
    return "Devuelto";
  }

  if (
    getTimestamp(loan.due_at) === null
  ) {
    return "Sin fecha verificable";
  }

  if (isOverdue(loan, currentTime)) {
    return "Vencido";
  }

  return "Activo";
}

function getReturnCompliance(loan) {
  const returnedAt = getTimestamp(
    getReturnDate(loan)
  );

  const dueAt = getTimestamp(
    loan.due_at
  );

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

function getEngineerName(
  loan,
  engineers
) {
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

// =====================================================
// STATISTICAL INDICATOR HELPERS
// =====================================================

function getAvailabilityVariant(
  percentage
) {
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
// APPLICATION DATA SERVICE
// =====================================================

async function loadApplicationData(
  canOperate,
  signal
) {
  const options = { signal };

  const [
    plans,
    categoriesResult,
    reportResult,
    engineers,
    loans,
  ] = await Promise.all([
    fetchCollection(
      "/plans",
      options
    ),

    apiRequest(
      "/categories",
      options
    ),

    apiRequest(
      "/reports/most-requested-plans?limit=10",
      options
    ),

    canOperate
      ? fetchCollection(
          "/engineers",
          options
        )
      : Promise.resolve([]),

    canOperate
      ? fetchCollection(
          "/loans",
          options
        )
      : Promise.resolve([]),
  ]);

  return {
    plans: getRecords(plans),

    categories: getRecords(
      categoriesResult?.data
    ),

    engineers: getRecords(engineers),

    loans: getRecords(loans),

    report: getRecords(
      reportResult?.data
    ),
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
// STATUS INDICATOR CONFIGURATION
// =====================================================

const STATUS_COLORS = {
  Devuelto: {
    color: "#15803d",
    background: "#dcfce7",
  },

  "A tiempo": {
    color: "#15803d",
    background: "#dcfce7",
  },

  Activo: {
    color: "#0369a1",
    background: "#e0f2fe",
  },

  Vencido: {
    color: "#b91c1c",
    background: "#fee2e2",
  },

  "Fuera de plazo": {
    color: "#b91c1c",
    background: "#fee2e2",
  },
};

const DEFAULT_STATUS_COLOR = {
  color: "#b45309",
  background: "#fef3c7",
};

// =====================================================
// REUSABLE STATUS INDICATOR
// =====================================================

function StatusIndicator({ status }) {
  const selectedColor =
    STATUS_COLORS[status] ||
    DEFAULT_STATUS_COLOR;

  return (
    <span
      style={{
        color: selectedColor.color,
        backgroundColor:
          selectedColor.background,
        padding: "6px 10px",
        borderRadius: "20px",
        fontSize: "12px",
        fontWeight: 600,
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: "7px",
          height: "7px",
          borderRadius: "50%",
          backgroundColor:
            selectedColor.color,
          flexShrink: 0,
        }}
      />

      {status}
    </span>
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
// REUSABLE DATA TABLE
// =====================================================

function DataTable({
  columns,
  records,
  renderRow,
  emptyMessage,
  label,
}) {
  return (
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
          {records.map(renderRow)}

          {records.length === 0 && (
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
  const recentLoans = [...loans]
    .sort(
      (first, second) =>
        Number(second.id) -
        Number(first.id)
    )
    .slice(0, 5);

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Préstamos recientes"
        description="Últimos movimientos registrados en el sistema."
        actionLabel="Ver todos"
        onAction={onNavigate}
      />

      <DataTable
        label="Préstamos recientes"
        columns={[
          "Préstamo",
          "Plano",
          "Ingeniero",
          "Vencimiento",
          "Estado",
        ]}
        records={recentLoans}
        emptyMessage="No hay préstamos registrados."
        renderRow={(loan) => (
          <tr key={loan.id}>
            <td>
              <strong>
                #{loan.id}
              </strong>
            </td>

            <td>
              <PlanInformation
                loan={loan}
              />
            </td>

            <td>
              {getEngineerName(
                loan,
                engineers
              )}
            </td>

            <td>
              {formatDate(
                loan.due_at
              )}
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
    )
    .slice(0, 5);

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Devoluciones recientes"
        description="Últimas entregas de planos registradas en el sistema."
        actionLabel="Ver devoluciones"
        onAction={onNavigate}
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
            <td>
              #{loan.id}
            </td>

            <td>
              <PlanInformation
                loan={loan}
              />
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
// QUICK ACTIONS CONFIGURATION
// =====================================================

const OPERATIONAL_ACTIONS = [
  {
    id: "loans",
    title: "Gestionar préstamos",
    description:
      "Controla las entregas y los vencimientos.",
    icon: "⇄",
    color: "#b45309",
    background: "#fef3c7",
  },
  {
    id: "returns",
    title: "Gestionar devoluciones",
    description:
      "Registra la recepción de documentos.",
    icon: "↶",
    color: "#15803d",
    background: "#dcfce7",
  },
  {
    id: "engineers",
    title: "Gestionar ingenieros",
    description:
      "Consulta y administra los registros.",
    icon: "♙",
    color: "#0f766e",
    background: "#ccfbf1",
  },
  {
    id: "reports",
    title: "Consultar reportes",
    description:
      "Analiza los indicadores del sistema.",
    icon: "▥",
    color: "#0369a1",
    background: "#e0f2fe",
  },
];

const INVENTORY_ACTION = {
  id: "catalog",
  title: "Administrar inventario",
  description:
    "Gestiona los planos y sus existencias.",
  icon: "▤",
  color: "#2563eb",
  background: "#dbeafe",
};

// =====================================================
// QUICK ACTIONS COMPONENT
// =====================================================

function QuickActions({
  canManagePlans,
  onNavigate,
}) {
  const actions = canManagePlans
    ? [
        ...OPERATIONAL_ACTIONS,
        INVENTORY_ACTION,
      ]
    : OPERATIONAL_ACTIONS;

  return (
    <section className="pa-panel">
      <SectionHeader
        title="Acciones rápidas"
        description="Accede directamente a las operaciones principales del sistema."
      />

      <div className="pa-category-grid">
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            className="pa-category-tile"
            onClick={() =>
              onNavigate(action.id)
            }
            style={{
              borderTop:
                `3px solid ${action.color}`,
              textAlign: "left",
              cursor: "pointer",
              minHeight: "110px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                color: action.color,
                backgroundColor:
                  action.background,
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
        ))}
      </div>
    </section>
  );
}

// =====================================================
// OPERATIONAL ALERT COMPONENT
// =====================================================

function OperationalAlert({
  overdueCount,
  unknownCount,
  onNavigate,
}) {
  if (
    overdueCount === 0 &&
    unknownCount === 0
  ) {
    return (
      <section
        className="pa-panel"
        style={{
          borderLeft:
            "4px solid #15803d",
          backgroundColor:
            "#f0fdf4",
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
          pendientes fuera del plazo establecido.
        </p>
      </section>
    );
  }

  const hasOverdue =
    overdueCount > 0;

  const color = hasOverdue
    ? "#b91c1c"
    : "#b45309";

  return (
    <section
      className="pa-panel pa-operator-alert"
      role="status"
      style={{
        borderLeft:
          `4px solid ${color}`,
        backgroundColor: hasOverdue
          ? "#fef2f2"
          : "#fffbeb",
      }}
    >
      <h2 style={{ color }}>
        Préstamos que requieren atención
      </h2>

      {hasOverdue && (
        <p>
          Hay{" "}
          <strong>
            {overdueCount}
          </strong>{" "}
          préstamos vencidos pendientes
          de devolución.
        </p>
      )}

      {unknownCount > 0 && (
        <p>
          Hay {unknownCount} préstamos
          pendientes cuya fecha de vencimiento
          no se pudo verificar.
        </p>
      )}

      <button
        type="button"
        className="pa-primary-button"
        onClick={() =>
          onNavigate("returns")
        }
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
// ADMINISTRATIVE AND PUBLIC DASHBOARD
// =====================================================

function Dashboard({
  user,
  data,
  canOperate,
  canManagePlans,
  onNavigate,
}) {
  const {
    plans,
    categories,
    engineers,
    loans,
  } = data;

  const [currentTime, setCurrentTime] =
    useState(() => Date.now());

  // Update time-dependent indicators.

  useEffect(() => {
    const interval = window.setInterval(
      () => {
        setCurrentTime(Date.now());
      },
      REFRESH_INTERVAL
    );

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  // ===================================================
  // INVENTORY STATISTICS
  // ===================================================

  const activePlans = plans.filter(
    (plan) => plan.is_active
  );

  const totalUnits = activePlans.reduce(
    (total, plan) =>
      total +
      getNumber(plan.total_units),
    0
  );

  const availableUnits = activePlans.reduce(
    (total, plan) =>
      total +
      getNumber(plan.available_units),
    0
  );

  const unavailableUnits =
    activePlans.reduce(
      (total, plan) =>
        total +
        Math.max(
          0,
          getNumber(plan.total_units) -
            getNumber(plan.available_units)
        ),
      0
    );

  const availabilityPercentage =
    totalUnits > 0
      ? Number(
          (
            (availableUnits / totalUnits) *
            100
          ).toFixed(1)
        )
      : null;

  // ===================================================
  // OPERATIONAL STATISTICS
  // ===================================================

  const activeLoans = loans.filter(
    (loan) => !isReturned(loan)
  );

  const overdueLoans = activeLoans.filter(
    (loan) =>
      isOverdue(
        loan,
        currentTime
      )
  );

  const unknownDueDates =
    activeLoans.filter(
      (loan) =>
        getTimestamp(
          loan.due_at
        ) === null
    );

  const returnedLoans = loans.filter(
    isReturned
  );

  const activeEngineers = engineers.filter(
    (engineer) =>
      engineer.is_active
  );

  const today = getDateKey(
    currentTime
  );

  const todayReturns =
    returnedLoans.filter(
      (loan) =>
        getDateKey(
          getReturnDate(loan)
        ) === today
    );

  const todayLoans = loans.filter(
    (loan) =>
      getDateKey(
        loan.loaned_at
      ) === today
  );

  // ===================================================
  // INVENTORY INDICATORS
  // ===================================================

  const inventoryIndicators = [
    {
      title: "Planos registrados",
      value: activePlans.length,
      description:
        "Referencias activas",
      icon: "▤",
      variant: "info",
    },
    {
      title: "Unidades totales",
      value: totalUnits,
      description:
        "Inventario documental activo",
      icon: "▦",
      variant: "neutral",
    },
    {
      title: "Unidades disponibles",
      value: availableUnits,
      description:
        "Disponibles para préstamo",
      icon: "✓",
      variant:
        availableUnits > 0
          ? "success"
          : "warning",
    },
    {
      title: "Unidades no disponibles",
      value: unavailableUnits,
      description:
        "Unidades de planos activos no disponibles",
      icon: "⇄",
      variant:
        unavailableUnits > 0
          ? "warning"
          : "success",
    },
    {
      title: "Categorías",
      value: categories.length,
      description:
        "Clasificaciones documentales",
      icon: "▣",
      variant: "info",
    },
    {
      title: "Disponibilidad",
      value: availabilityPercentage,
      unit: "%",
      description:
        "Porcentaje del inventario activo",
      icon: "%",
      variant: getAvailabilityVariant(
        availabilityPercentage
      ),
    },
  ];

  // ===================================================
  // PRIVATE OPERATIONAL INDICATORS
  // ===================================================

  const operationalIndicators = [
    {
      title: "Ingenieros activos",
      value: activeEngineers.length,
      description:
        "Ingenieros habilitados",
      icon: "♙",
      variant: "info",
    },
    {
      title: "Préstamos pendientes",
      value: activeLoans.length,
      description:
        "Pendientes de devolución",
      icon: "⇄",
      variant:
        activeLoans.length > 0
          ? "warning"
          : "success",
    },
    {
      title: "Préstamos vencidos",
      value: overdueLoans.length,
      description:
        overdueLoans.length > 0
          ? "Requieren atención inmediata"
          : unknownDueDates.length > 0
            ? "Existen fechas sin verificar"
            : "No hay préstamos vencidos",
      icon: "!",
      variant:
        overdueLoans.length > 0
          ? "danger"
          : unknownDueDates.length > 0
            ? "warning"
            : "success",
    },
    {
      title: "Devoluciones",
      value: returnedLoans.length,
      description:
        "Total de préstamos devueltos",
      icon: "↶",
      variant: "operator",
    },
    {
      title: "Préstamos de hoy",
      value: todayLoans.length,
      description:
        "Entregas realizadas durante el día",
      icon: "▦",
      variant: "info",
    },
    {
      title: "Devoluciones de hoy",
      value: todayReturns.length,
      description:
        "Documentos recibidos durante el día",
      icon: "✓",
      variant: "success",
    },
    {
      title: "Préstamos históricos",
      value: loans.length,
      description:
        "Total de movimientos registrados",
      icon: "▥",
      variant: "neutral",
    },
    {
      title: "Ingenieros registrados",
      value: engineers.length,
      description:
        "Total de registros de ingenieros",
      icon: "♙",
      variant: "info",
    },
  ];

  // ===================================================
  // DASHBOARD INTERFACE
  // ===================================================

  return (
    <>
      {/* Welcome section */}

      <section className="pa-welcome">
        <div>
          <span>
            {canManagePlans
              ? "ADMINISTRACIÓN DEL SISTEMA"
              : "BIENVENIDO A PLANS ARCHIVE"}
          </span>

          <h2>
            {canManagePlans
              ? "Panel de administración"
              : "Control de planos en un solo lugar"}
          </h2>

          <p>
            {canManagePlans
              ? "Administra el inventario documental, supervisa las operaciones y consulta los indicadores del sistema."
              : "Consulta los planos de ingeniería, sus categorías y disponibilidad desde una plataforma centralizada."}
          </p>

          {user && (
            <small>
              Bienvenido,{" "}
              {user.name || user.email}
            </small>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            onNavigate("catalog")
          }
        >
          {canManagePlans
            ? "Administrar inventario →"
            : "Explorar planos →"}
        </button>
      </section>

      {/* Inventory statistics */}

      <SectionHeader
        title="Resumen del inventario"
        description="Indicadores de disponibilidad documental."
      />

      <section
        className="pa-stats-grid"
        aria-label="Indicadores de inventario"
      >
        {inventoryIndicators.map(
          (indicator) => (
            <StatCard
              key={indicator.title}
              title={indicator.title}
              value={indicator.value}
              description={
                indicator.description
              }
              icon={indicator.icon}
              unit={indicator.unit}
              variant={indicator.variant}
            />
          )
        )}
      </section>

      {/* Private operational indicators */}

      {canOperate && (
        <>
          <SectionHeader
            title="Resumen operativo"
            description="Seguimiento de préstamos, devoluciones e ingenieros."
          />

          <section
            className="pa-stats-grid"
            aria-label="Indicadores operativos"
          >
            {operationalIndicators.map(
              (indicator) => (
                <StatCard
                  key={indicator.title}
                  title={indicator.title}
                  value={indicator.value}
                  description={
                    indicator.description
                  }
                  icon={indicator.icon}
                  variant={
                    indicator.variant
                  }
                />
              )
            )}
          </section>

          {/* Operational alerts */}

          <OperationalAlert
            overdueCount={
              overdueLoans.length
            }
            unknownCount={
              unknownDueDates.length
            }
            onNavigate={onNavigate}
          />

          {/* Quick actions */}

          <QuickActions
            canManagePlans={
              canManagePlans
            }
            onNavigate={onNavigate}
          />

          {/* Recent operational activity */}

          <RecentLoans
            loans={loans}
            engineers={engineers}
            currentTime={currentTime}
            onNavigate={() =>
              onNavigate("loans")
            }
          />

          <RecentReturns
            loans={loans}
            engineers={engineers}
            onNavigate={() =>
              onNavigate("returns")
            }
          />
        </>
      )}

      {/* Reports shortcut */}

      <section className="pa-panel">
        <SectionHeader
          title="Reportes y estadísticas"
          description="Consulta los indicadores de inventario, los planos más solicitados y los reportes disponibles para tu perfil."
          actionLabel="Ver reportes →"
          onAction={() =>
            onNavigate("reports")
          }
        />
      </section>

      {/* Read-only catalog */}

      <PlanCatalog
        plans={plans}
        categories={categories}
        canManagePlans={false}
      />
    </>
  );
}

// =====================================================
// CATEGORIES COMPONENT
// =====================================================

function Categories({
  categories,
  plans,
}) {
  return (
    <section className="pa-panel">
      <div className="pa-catalog__heading">
        <div>
          <h2>
            Categorías registradas
          </h2>

          <p>
            Clasificación de los documentos
            de ingeniería.
          </p>
        </div>

        <span>
          {categories.length} categorías
        </span>
      </div>

      <div className="pa-category-grid">
        {categories.map((category) => {
          const categoryPlans =
            plans.filter(
              (plan) =>
                plan.is_active &&
                String(plan.category_id) ===
                  String(category.id)
            );

          const totalUnits =
            categoryPlans.reduce(
              (total, plan) =>
                total +
                getNumber(
                  plan.total_units
                ),
              0
            );

          const availableUnits =
            categoryPlans.reduce(
              (total, plan) =>
                total +
                getNumber(
                  plan.available_units
                ),
              0
            );

          const percentage =
            totalUnits > 0
              ? Math.min(
                  100,
                  Math.max(
                    0,
                    (availableUnits /
                      totalUnits) *
                      100
                  )
                )
              : null;

          return (
            <div
              className="pa-category-tile"
              key={category.id}
              style={{
                borderTop:
                  "3px solid #2563eb",
              }}
            >
              <span aria-hidden="true">
                ▣
              </span>

              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                }}
              >
                <strong>
                  {category.name}
                </strong>

                <p>
                  {categoryPlans.length}{" "}
                  planos activos
                </p>

                <small>
                  {availableUnits} de{" "}
                  {totalUnits} unidades
                  disponibles
                </small>

                {percentage !== null && (
                  <progress
                    value={percentage}
                    max={100}
                    aria-label={
                      `Disponibilidad de ${category.name}`
                    }
                    style={{
                      display: "block",
                      width: "100%",
                      height: "10px",
                      marginTop: "12px",
                      accentColor:
                        percentage >= 80
                          ? "#15803d"
                          : percentage >= 40
                            ? "#b45309"
                            : "#b91c1c",
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {categories.length === 0 && (
        <p>
          No hay categorías registradas.
        </p>
      )}
    </section>
  );
}

// =====================================================
// PLAN REGISTRATION FORM
// =====================================================

function PlanForm({
  categories,
  onCancel,
  onCreated,
}) {
  const [form, setForm] =
    useState({
      ...EMPTY_PLAN,
    });

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  // ===================================================
  // FORM FIELD HANDLER
  // ===================================================

  function handleChange(event) {
    const { name, value } =
      event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setError("");
  }

  // ===================================================
  // FORM SUBMISSION
  // ===================================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = {
        code: form.code.trim(),

        title: form.title.trim(),

        description:
          form.description.trim(),

        category_id:
          Number(form.category_id),

        total_units:
          Number(form.total_units),
      };

      // Required field validation.

      if (
        !payload.code ||
        !payload.title
      ) {
        throw new Error(
          "El código y el nombre son obligatorios."
        );
      }

      // Field length validation.

      if (payload.code.length > 60) {
        throw new Error(
          "El código no puede superar los 60 caracteres."
        );
      }

      if (payload.title.length > 200) {
        throw new Error(
          "El nombre no puede superar los 200 caracteres."
        );
      }

      // Category validation.

      if (
        !Number.isInteger(
          payload.category_id
        ) ||
        payload.category_id <= 0 ||
        !categories.some(
          (category) =>
            Number(category.id) ===
            payload.category_id
        )
      ) {
        throw new Error(
          "Selecciona una categoría válida."
        );
      }

      // Inventory validation.

      if (
        form.total_units === "" ||
        !Number.isInteger(
          payload.total_units
        ) ||
        payload.total_units < 0
      ) {
        throw new Error(
          "Ingresa una cantidad de unidades válida."
        );
      }

      // Register the plan through the API.

      const result = await apiRequest(
        "/plans",
        {
          method: "POST",
          body: JSON.stringify(
            payload
          ),
        }
      );

      if (!result?.data?.id) {
        throw new Error(
          "El servidor no confirmó el registro del plano."
        );
      }

      await onCreated(
        result.data
      );
    } catch (err) {
      setError(
        err?.message ||
          "No fue posible registrar el plano."
      );
    } finally {
      setSaving(false);
    }
  }

  // ===================================================
  // FORM INTERFACE
  // ===================================================

  return (
    <section
      className="pa-panel pa-create-panel"
      aria-busy={saving}
    >
      <div className="pa-form-heading">
        <h2>
          Registrar nuevo plano
        </h2>

        <p>
          Completa la información del
          nuevo documento.
        </p>
      </div>

      <form
        className="pa-create-form"
        onSubmit={handleSubmit}
      >
        <label>
          Código del plano

          <input
            name="code"
            type="text"
            required
            maxLength={60}
            placeholder="Ej. ARQ-001"
            value={form.code}
            onChange={handleChange}
            disabled={saving}
          />
        </label>

        <label>
          Nombre del plano

          <input
            name="title"
            type="text"
            required
            maxLength={200}
            placeholder="Nombre del documento"
            value={form.title}
            onChange={handleChange}
            disabled={saving}
          />
        </label>

        <label>
          Categoría

          <select
            name="category_id"
            required
            value={form.category_id}
            onChange={handleChange}
            disabled={saving}
          >
            <option value="">
              Selecciona una categoría
            </option>

            {categories.map(
              (category) => (
                <option
                  key={category.id}
                  value={category.id}
                >
                  {category.name}
                </option>
              )
            )}
          </select>
        </label>

        <label>
          Cantidad de unidades

          <input
            name="total_units"
            type="number"
            min="0"
            step="1"
            required
            value={form.total_units}
            onChange={handleChange}
            disabled={saving}
          />
        </label>

        <label className="pa-create-full">
          Descripción

          <textarea
            name="description"
            rows={4}
            placeholder="Descripción del documento..."
            value={form.description}
            onChange={handleChange}
            disabled={saving}
          />
        </label>

        {categories.length === 0 && (
          <p
            className="pa-create-error pa-create-full"
            role="status"
          >
            No hay categorías disponibles
            para registrar un plano.
          </p>
        )}

        {error && (
          <p
            className="pa-create-error pa-create-full"
            role="alert"
          >
            {error}
          </p>
        )}

        <div className="pa-form-actions pa-create-full">
          <button
            type="button"
            className="pa-secondary-button"
            onClick={onCancel}
            disabled={saving}
          >
            Cancelar
          </button>

          <button
            type="submit"
            className="pa-primary-button"
            disabled={
              saving ||
              categories.length === 0
            }
          >
            {saving
              ? "Guardando..."
              : "Guardar plano"}
          </button>
        </div>
      </form>
    </section>
  );
}

// =====================================================
// SIDEBAR COMPONENT
// REUSABLE NAVIGATION MENU INTEGRATION
// =====================================================

function Sidebar({
  menu,
  currentPage,
  roleName,
  role,
  disabled,
  onNavigate,
}) {
  const isOperator =
    role === "operator";

  return (
    <aside className="pa-sidebar">
      {/* Application brand */}

      <div className="pa-brand">
        <div
          className="pa-brand-icon"
          aria-hidden="true"
          style={{
            backgroundColor: isOperator
              ? "#0f766e"
              : "#2563eb",
          }}
        >
          ▤
        </div>

        <div>
          <strong>
            Plans Archive
          </strong>

          <small>
            Gestión documental
          </small>
        </div>
      </div>

      {/* Reusable role-based navigation */}

      <NavigationMenu
        items={menu}
        active={currentPage.id}
        onChange={onNavigate}
        disabled={disabled}
        role={role}
      />

      {/* Current role information */}

      <div className="pa-sidebar-bottom">
        <strong>
          Plans Archive
        </strong>

        <small>
          Perfil: {roleName}
        </small>

        <small>
          Sistema de gestión de planos
        </small>
      </div>
    </aside>
  );
}

// =====================================================
// ACCOUNT ACTIONS COMPONENT
// =====================================================

function AccountActions({
  user,
  roleName,
  loggingOut,
  onLogin,
  onLogout,
}) {
  const isOperator =
    user?.role === "operator";

  const accountColor = isOperator
    ? "#0f766e"
    : "#1d4ed8";

  const accountBackground = isOperator
    ? "#ccfbf1"
    : "#dbeafe";

  const initial =
    String(
      user?.name ||
        user?.email ||
        "U"
    )
      .trim()
      .charAt(0)
      .toUpperCase() || "U";

  return (
    <div
      className="pa-account"
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "12px",
        minWidth: 0,
      }}
    >
      {user ? (
        <>
          {/* Account information */}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              minWidth: 0,
            }}
          >
            {/* User avatar */}

            <span
              aria-hidden="true"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "42px",
                height: "42px",
                flexShrink: 0,
                borderRadius: "50%",
                backgroundColor:
                  accountBackground,
                color: accountColor,
                fontSize: "16px",
                fontWeight: 700,
              }}
            >
              {initial}
            </span>

            {/* User name and role */}

            <div
              style={{
                minWidth: 0,
              }}
            >
              <strong
                style={{
                  display: "block",
                  fontSize: "14px",
                  color: "#172b4d",
                  overflowWrap: "anywhere",
                }}
              >
                {user.name ||
                  user.email ||
                  "Usuario"}
              </strong>

              <p
                style={{
                  margin: "4px 0 0",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: accountColor,
                }}
              >
                {roleName}
              </p>
            </div>
          </div>

          {/* Logout action */}

          <button
            type="button"
            className="pa-secondary-button"
            onClick={onLogout}
            disabled={loggingOut}
            aria-busy={loggingOut}
          >
            {loggingOut
              ? "Cerrando sesión..."
              : "Cerrar sesión"}
          </button>
        </>
      ) : (
        <>
          {/* Public access indicator */}

          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 12px",
              borderRadius: "20px",
              backgroundColor:
                "#f1f5f9",
              color: "#475569",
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
                backgroundColor:
                  "#64748b",
              }}
            />

            Visitante
          </span>

          {/* Login action */}

          <button
            type="button"
            className="pa-primary-button"
            onClick={onLogin}
          >
            Iniciar sesión
          </button>
        </>
      )}
    </div>
  );
}

// =====================================================
// TOPBAR COMPONENT
// REUSABLE PAGE HEADER INTEGRATION
// =====================================================

function Topbar({
  currentPage,
  user,
  roleName,
  loggingOut,
  onLogin,
  onLogout,
}) {
  return (
    <div
      className="pa-topbar"
      style={{
        display: "block",
        width: "100%",
        padding: "24px 24px 0",
        backgroundColor:
          "transparent",
        border: "none",
        boxShadow: "none",
        boxSizing: "border-box",
        minWidth: 0,
      }}
    >
      <PageHeader
        title={currentPage.name}
        subtitle={
          currentPage.description
        }
        eyebrow={
          currentPage.eyebrow
        }
        icon={currentPage.icon}
        variant={
          currentPage.variant ||
          "default"
        }
        headingLevel={1}
        actions={
          <AccountActions
            user={user}
            roleName={roleName}
            loggingOut={loggingOut}
            onLogin={onLogin}
            onLogout={onLogout}
          />
        }
      />
    </div>
  );
}

// =====================================================
// APPLICATION ERROR COMPONENT
// =====================================================

function ApplicationError({
  onRetry,
}) {
  return (
    <section className="pa-panel">
      <h2>
        Información no disponible
      </h2>

      <p>
        No fue posible cargar los datos
        necesarios para mostrar esta vista.
      </p>

      <button
        type="button"
        className="pa-primary-button"
        onClick={onRetry}
      >
        Intentar nuevamente
      </button>
    </section>
  );
}

// =====================================================
// MAIN APPLICATION
// =====================================================

export default function App() {
  // ===================================================
  // AUTHENTICATION STATE
  // ===================================================

  const [user, setUser] =
    useState(null);

  const [
    restoringSession,
    setRestoringSession,
  ] = useState(
    () => Boolean(getToken())
  );

  const [showLogin, setShowLogin] =
    useState(false);

  const [loggingOut, setLoggingOut] =
    useState(false);

  // ===================================================
  // NAVIGATION STATE
  // ===================================================

  const [page, setPage] =
    useState("dashboard");

  // ===================================================
  // APPLICATION DATA
  // ===================================================

  const [data, setData] =
    useState(EMPTY_DATA);

  const [loading, setLoading] =
    useState(true);

  const [dataReady, setDataReady] =
    useState(false);

  const [error, setError] =
    useState("");

  const [revision, setRevision] =
    useState(0);

  // ===================================================
  // INTERFACE STATE
  // ===================================================

  const [showPlanForm, setShowPlanForm] =
    useState(false);

  const [successMessage, setSuccessMessage] =
    useState("");

  // ===================================================
  // ROLE PERMISSIONS
  // ===================================================

  const authenticated =
    Boolean(user);

  const isAdmin =
    user?.role === "admin";

  const isOperator =
    user?.role === "operator";

  const canManagePlans =
    isAdmin;

  const canOperate =
    canOperateSystem(user);

  const roleName =
    getRoleName(user);

  // ===================================================
  // RESTORE AUTHENTICATION SESSION
  // ===================================================

  useEffect(() => {
    if (!getToken()) {
      return;
    }

    let active = true;

    getCurrentUser()
      .then((authenticatedUser) => {
        if (active) {
          setUser(
            authenticatedUser
          );
        }
      })
      .catch(() => {
        if (active) {
          clearToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setRestoringSession(
            false
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // ===================================================
  // SYNCHRONIZE APPLICATION DATA
  // ===================================================

  useEffect(() => {
    if (restoringSession) {
      return;
    }

    const controller =
      new AbortController();

    const currentToken =
      getToken();

    loadApplicationData(
      canOperate,
      controller.signal
    )
      .then((result) => {
        if (
          !controller.signal.aborted &&
          currentToken === getToken()
        ) {
          setData(result);
          setDataReady(true);
          setError("");
        }
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          currentToken !== getToken()
        ) {
          return;
        }

        // Handle expired authentication.

        if (
          err?.status === 401 &&
          currentToken
        ) {
          clearToken();

          setUser(null);
          setData(EMPTY_DATA);
          setDataReady(false);
          setPage("dashboard");
          setShowPlanForm(false);
          setSuccessMessage("");
          setShowLogin(true);
          setLoading(true);

          setError(
            "Tu sesión ha expirado. Inicia sesión nuevamente."
          );

          return;
        }

        setError(
          err?.message ||
            "No fue posible cargar la información."
        );
      })
      .finally(() => {
        if (
          !controller.signal.aborted &&
          currentToken === getToken()
        ) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [
    authenticated,
    canOperate,
    restoringSession,
    revision,
  ]);

  // ===================================================
  // REFRESH APPLICATION DATA
  // ===================================================

  async function refreshData() {
    const currentToken =
      getToken();

    setError("");

    try {
      const result =
        await loadApplicationData(
          canOperate
        );

      if (
        currentToken !== getToken()
      ) {
        throw new Error(
          "La sesión cambió durante la actualización."
        );
      }

      setData(result);
      setDataReady(true);

      return result;
    } catch (err) {
      if (
        currentToken === getToken()
      ) {
        setError(
          err?.message ||
            "No fue posible actualizar la información."
        );

        if (
          err?.status === 401 &&
          currentToken
        ) {
          clearToken();

          setUser(null);
          setData(EMPTY_DATA);
          setDataReady(false);
          setPage("dashboard");
          setShowPlanForm(false);
          setSuccessMessage("");
          setShowLogin(true);
          setLoading(true);
        }
      }

      throw err;
    }
  }

  // ===================================================
  // RETRY DATA LOADING
  // ===================================================

  function retryLoad() {
    setLoading(true);
    setError("");

    setRevision(
      (current) => current + 1
    );
  }

  // ===================================================
  // APPLICATION NAVIGATION
  // ===================================================

  function navigate(nextPage) {
    const destination =
      MENU_ITEMS.find(
        (item) =>
          item.id === nextPage
      );

    if (
      !destination ||
      loggingOut
    ) {
      return;
    }

    // Validate private navigation.

    if (
      !canAccessPage(
        destination,
        user
      )
    ) {
      if (!user) {
        setShowLogin(true);
      } else {
        setError(
          "No tienes permisos para acceder a este módulo."
        );
      }

      return;
    }

    setPage(nextPage);
    setShowPlanForm(false);
    setSuccessMessage("");

    window.scrollTo({
      top: 0,
      behavior: "auto",
    });
  }

  // ===================================================
  // LOGIN HANDLER
  // ===================================================

  function handleLogin(
    authenticatedUser
  ) {
    setUser(authenticatedUser);
    setShowLogin(false);
    setPage("dashboard");
    setData(EMPTY_DATA);
    setDataReady(false);
    setLoading(true);
    setError("");
    setSuccessMessage("");
    setShowPlanForm(false);
  }

  // ===================================================
  // LOGOUT HANDLER
  // ===================================================

  async function handleLogout() {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);

    try {
      await logout();
    } catch (err) {
      console.error(
        "Logout request failed:",
        err
      );
    } finally {
      clearToken();

      setUser(null);
      setData(EMPTY_DATA);
      setDataReady(false);
      setShowLogin(false);
      setShowPlanForm(false);
      setSuccessMessage("");
      setError("");
      setPage("dashboard");
      setLoading(true);
      setLoggingOut(false);
    }
  }

  // ===================================================
  // PLAN REGISTRATION HANDLER
  // ===================================================

  async function handlePlanCreated(plan) {
    setShowPlanForm(false);

    setSuccessMessage(
      `El plano ${plan.code} se registró correctamente.`
    );

    try {
      await refreshData();
    } catch {
      // The plan was successfully created.
      // Refresh errors are displayed separately.
    }
  }

  // ===================================================
  // DERIVED NAVIGATION DATA
  // ===================================================

  const visibleMenu =
    getVisibleMenu(user);

  const currentPage =
    visibleMenu.find(
      (item) =>
        item.id === page
    ) || visibleMenu[0];

  // ===================================================
  // SESSION LOADING SCREEN
  // ===================================================

  if (restoringSession) {
    return (
      <div className="pa-login-page">
        <LoadingState />
      </div>
    );
  }

  // ===================================================
  // LOGIN SCREEN
  // ===================================================

  if (showLogin && !user) {
    return (
      <div className="pa-login-page">
        <button
          type="button"
          className="pa-back-button"
          onClick={() =>
            setShowLogin(false)
          }
        >
          ← Volver al panel
        </button>

        <Login
          onLogin={handleLogin}
        />
      </div>
    );
  }

  // ===================================================
  // MAIN APPLICATION INTERFACE
  // ===================================================

  return (
    <div className="pa-app">
      {/* Reusable sidebar navigation */}

      <Sidebar
        menu={visibleMenu}
        currentPage={currentPage}
        roleName={roleName}
        role={user?.role}
        disabled={loggingOut}
        onNavigate={navigate}
      />

      {/* Main application content */}

      <main className="pa-main">
        {/* Semantic page header */}

        <Topbar
          currentPage={currentPage}
          user={user}
          roleName={roleName}
          loggingOut={loggingOut}
          onLogin={() =>
            setShowLogin(true)
          }
          onLogout={handleLogout}
        />

        {/* Page content */}

        <div className="pa-main-content">
          {/* Error notifications */}

          {error && (
            <ErrorMessage
              message={error}
              onRetry={retryLoad}
            />
          )}

          {/* Success notifications */}

          {successMessage && (
            <div
              className="pa-success-message"
              role="status"
            >
              ✓ {successMessage}
            </div>
          )}

          {/* Loading and error states */}

          {loading || loggingOut ? (
            <LoadingState />
          ) : !dataReady ? (
            <ApplicationError
              onRetry={retryLoad}
            />
          ) : (
            <>
              {/* Role-based dashboard */}

              {currentPage.id ===
                "dashboard" && (
                isOperator ? (
                  <OperatorDashboard
                    user={user}
                    data={data}
                    onNavigate={navigate}
                    onRefresh={refreshData}
                  />
                ) : (
                  <Dashboard
                    user={user}
                    data={data}
                    canOperate={canOperate}
                    canManagePlans={
                      canManagePlans
                    }
                    onNavigate={navigate}
                  />
                )
              )}

              {/* Plan catalog */}

              {currentPage.id ===
                "catalog" && (
                <>
                  <div className="pa-catalog-actions">
                    <div>
                      <h2>
                        Inventario de planos
                      </h2>

                      <p>
                        {canManagePlans
                          ? "Administra la información y disponibilidad de los documentos."
                          : "Consulta la información y disponibilidad de los documentos."}
                      </p>
                    </div>

                    {canManagePlans && (
                      <button
                        type="button"
                        className="pa-primary-button"
                        aria-expanded={
                          showPlanForm
                        }
                        onClick={() => {
                          setSuccessMessage("");

                          setShowPlanForm(
                            (current) =>
                              !current
                          );
                        }}
                      >
                        {showPlanForm
                          ? "Cerrar formulario"
                          : "+ Nuevo plano"}
                      </button>
                    )}
                  </div>

                  {/* Plan registration */}

                  {showPlanForm &&
                    canManagePlans && (
                      <PlanForm
                        categories={
                          data.categories
                        }
                        onCancel={() =>
                          setShowPlanForm(
                            false
                          )
                        }
                        onCreated={
                          handlePlanCreated
                        }
                      />
                    )}

                  {/* Inventory catalog */}

                  <PlanCatalog
                    plans={data.plans}
                    categories={
                      data.categories
                    }
                    canManagePlans={
                      canManagePlans
                    }
                    onRefresh={
                      refreshData
                    }
                  />
                </>
              )}

              {/* Categories module */}

              {currentPage.id ===
                "categories" && (
                <Categories
                  categories={
                    data.categories
                  }
                  plans={data.plans}
                />
              )}

              {/* Engineers module */}

              {currentPage.id ===
                "engineers" &&
                canOperate && (
                  <Engineers
                    engineers={
                      data.engineers
                    }
                    canOperate={
                      canOperate
                    }
                    onRefresh={
                      refreshData
                    }
                  />
                )}

              {/* Loans module */}

              {currentPage.id ===
                "loans" &&
                canOperate && (
                  <Loans
                    plans={data.plans}
                    engineers={
                      data.engineers
                    }
                    loans={data.loans}
                    canOperate={
                      canOperate
                    }
                    onRefresh={
                      refreshData
                    }
                  />
                )}

              {/* Returns module */}

              {currentPage.id ===
                "returns" &&
                canOperate && (
                  <Returns
                    loans={data.loans}
                    engineers={
                      data.engineers
                    }
                    canOperate={
                      canOperate
                    }
                    onRefresh={
                      refreshData
                    }
                  />
                )}

              {/* Reports and analytics */}

              {currentPage.id ===
                "reports" && (
                <Reports
                  report={data.report}
                  plans={data.plans}
                  categories={
                    data.categories
                  }
                  engineers={
                    canOperate
                      ? data.engineers
                      : []
                  }
                  loans={
                    canOperate
                      ? data.loans
                      : []
                  }
                  authenticated={
                    canOperate
                  }
                  onRefresh={
                    refreshData
                  }
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}