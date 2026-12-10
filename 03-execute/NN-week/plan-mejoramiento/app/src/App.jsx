import { useEffect, useRef, useState } from "react";

// =====================================================
// APPLICATION IMPORTS
// =====================================================

import Login from "./components/Login";
import PageHeader from "./components/layout/PageHeader";
import NavigationMenu from "./components/navigation/NavigationMenu";

import PlanCatalog from "./components/plans/PlanCatalog";
import Engineers from "./components/engineers/Engineers";
import Loans from "./components/loans/Loans";
import Returns from "./components/returns/Returns";
import Reports from "./components/reports/Reports";

import OperatorDashboard from "./components/dashboard/OperatorDashboard";
import EngineerDashboard from "./components/dashboard/EngineerDashboard";
import EngineerLoans from "./components/loans/EngineerLoans";
import EngineerReturns from "./components/returns/EngineerReturns";

import UserProfile from "./components/profile/UserProfile";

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

import {
  getTimestamp,
  getDateKey,
  formatDateTime,
  isOverdue as isDeadlineOverdue,
  getReturnCompliance as calculateReturnCompliance,
} from "./utils/dates";

// =====================================================
// PLANS ARCHIVE
// APPLICATION CONFIGURATION
// =====================================================

const REFRESH_INTERVAL = 30000;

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
    roles: ["admin", "operator"],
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
    roles: ["admin", "operator", "engineer"],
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
    roles: ["admin", "operator", "engineer"],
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
  {
    id: "profile",
    name: "Mi perfil",
    icon: "♙",
    private: true,
    roles: ["admin", "operator", "engineer"],
    variant: "info",
    eyebrow: "Gestión de cuenta",
    description:
      "Consulta tu información personal, permisos y seguridad de la cuenta.",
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
  engineer: "Ingeniero",
};

const COLORS = {
  primary: "#2563eb",
  operator: "#0f766e",
  engineer: "#7c3aed",
  success: "#15803d",
  warning: "#b45309",
  danger: "#b91c1c",
  neutral: "#64748b",
};

// =====================================================
// ROLE AND PERMISSION HELPERS
// =====================================================

function canOperateSystem(user) {
  return (
    user?.role === "admin" ||
    user?.role === "operator"
  );
}

function isEngineerAccount(user) {
  return user?.role === "engineer";
}

function canAccessProfile(user) {
  return (
    canOperateSystem(user) ||
    isEngineerAccount(user)
  );
}

function canAccessPage(item, user) {
  if (!item) {
    return false;
  }

  if (Array.isArray(item.roles)) {
    return Boolean(
      user && item.roles.includes(user.role)
    );
  }

  if (!item.private) {
    return true;
  }

  return canOperateSystem(user);
}

function getRoleName(user) {
  if (!user) {
    return "Visitante";
  }

  return Object.hasOwn(ROLE_NAMES, user.role)
    ? ROLE_NAMES[user.role]
    : "Usuario";
}

function getRoleColor(user) {
  if (isEngineerAccount(user)) {
    return COLORS.engineer;
  }

  if (user?.role === "operator") {
    return COLORS.operator;
  }

  return COLORS.primary;
}

function getVisibleMenu(user) {
  return MENU_ITEMS
    .filter((item) => canAccessPage(item, user))
    .map((item) => {
      if (isEngineerAccount(user)) {
        switch (item.id) {
          case "dashboard":
            return {
              ...item,
              name: "Mi panel",
              variant: "info",
              eyebrow: "Portal del ingeniero",
              description:
                "Consulta tus préstamos, devoluciones, vencimientos y disponibilidad de cupos.",
            };

          case "loans":
            return {
              ...item,
              name: "Mis préstamos",
              variant: "warning",
              eyebrow: "Préstamos personales",
              description:
                "Consulta tus planos prestados, fechas de vencimiento e historial personal.",
            };

          case "returns":
            return {
              ...item,
              name: "Mis devoluciones",
              variant: "success",
              eyebrow: "Historial personal",
              description:
                "Consulta tus devoluciones y el cumplimiento de los plazos establecidos.",
            };

          case "reports":
            return {
              ...item,
              name: "Reportes públicos",
              variant: "info",
              eyebrow: "Información pública",
              description:
                "Consulta los indicadores públicos y los planos más solicitados.",
            };

          case "profile":
            return {
              ...item,
              variant: "info",
              eyebrow: "Cuenta del ingeniero",
              description:
                "Consulta tu identificación, información personal y permisos de acceso.",
            };

          default:
            return item;
        }
      }

      if (item.id === "profile") {
        return {
          ...item,
          variant:
            user?.role === "operator"
              ? "operator"
              : "admin",
        };
      }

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
  if (Array.isArray(value)) {
    return value;
  }

  return Array.isArray(value?.data)
    ? value.data
    : [];
}

function getNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
}

function getUnits(value) {
  const number = Number(value);

  return Number.isSafeInteger(number) && number >= 0
    ? number
    : 0;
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

function getErrorMessage(error, fallback) {
  return (
    typeof error?.message === "string" &&
    error.message.trim()
  )
    ? error.message
    : fallback;
}

function isAuthenticationError(error) {
  return Number(error?.status) === 401;
}

function isValidUser(user) {
  return Boolean(
    user &&
    typeof user === "object" &&
    Number.isSafeInteger(Number(user.id)) &&
    Number(user.id) > 0 &&
    Object.hasOwn(ROLE_NAMES, user.role)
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

function isOverdue(loan, currentTime) {
  return (
    !isReturned(loan) &&
    isDeadlineOverdue(loan?.due_at, currentTime)
  );
}

function getLoanStatus(loan, currentTime) {
  if (isReturned(loan)) {
    return "Devuelto";
  }

  if (getTimestamp(loan?.due_at) === null) {
    return "Sin fecha verificable";
  }

  return isOverdue(loan, currentTime)
    ? "Vencido"
    : "Activo";
}

function getReturnCompliance(loan) {
  const compliance = calculateReturnCompliance(
    loan?.due_at,
    getReturnDate(loan)
  );

  const labels = {
    on_time: "A tiempo",
    late: "Fuera de plazo",
    unknown: "Sin fecha verificable",
  };

  return labels[compliance] || labels.unknown;
}

function getPlanCode(loan) {
  return (
    loan?.plan_code_snapshot ||
    loan?.plan?.code ||
    "—"
  );
}

function getPlanTitle(loan) {
  return (
    loan?.plan_title_snapshot ||
    loan?.plan?.title ||
    "Plano sin identificar"
  );
}

function getEngineerName(loan, engineers) {
  return (
    loan?.engineer?.full_name ||
    engineers.find(
      (engineer) =>
        String(engineer.id) === String(loan?.engineer_id)
    )?.full_name ||
    "Ingeniero sin identificar"
  );
}

// =====================================================
// INVENTORY AND STATISTICAL HELPERS
// =====================================================

function getAvailabilityVariant(percentage) {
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

function calculateInventory(plans) {
  const activePlans = plans.filter(isActiveRecord);

  const totalUnits = activePlans.reduce(
    (total, plan) =>
      total + getUnits(plan.total_units),
    0
  );

  const availableUnits = activePlans.reduce(
    (total, plan) =>
      total +
      Math.min(
        getUnits(plan.total_units),
        getUnits(plan.available_units)
      ),
    0
  );

  const unavailableUnits = totalUnits - availableUnits;

  const availabilityPercentage = totalUnits > 0
    ? Number(
        ((availableUnits / totalUnits) * 100).toFixed(1)
      )
    : null;

  return {
    activePlans,
    totalUnits,
    availableUnits,
    unavailableUnits,
    availabilityPercentage,
  };
}

// =====================================================
// APPLICATION DATA SERVICE
// =====================================================

async function loadApplicationData(canOperate, signal) {
  const options = { signal };

  const [
    plans,
    categoriesResult,
    reportResult,
    engineers,
    loans,
  ] = await Promise.all([
    fetchCollection("/plans", options),

    apiRequest("/categories", options),

    apiRequest(
      "/reports/most-requested-plans?limit=10",
      options
    ),

    canOperate
      ? fetchCollection("/engineers", options)
      : Promise.resolve([]),

    canOperate
      ? fetchCollection("/loans", options)
      : Promise.resolve([]),
  ]);

  return {
    plans: getRecords(plans),
    categories: getRecords(categoriesResult?.data),
    engineers: getRecords(engineers),
    loans: getRecords(loans),
    report: getRecords(reportResult?.data),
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

        {description && <p>{description}</p>}
      </div>

      {actionLabel && typeof onAction === "function" && (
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
    STATUS_COLORS[status] || DEFAULT_STATUS_COLOR;

  return (
    <span
      style={{
        color: selectedColor.color,
        backgroundColor: selectedColor.background,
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
          backgroundColor: selectedColor.color,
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
      <strong>{getPlanCode(loan)}</strong>

      <small
        style={{
          display: "block",
          marginTop: "4px",
          color: COLORS.neutral,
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
              <th key={column} scope="col">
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
        getNumber(second.id) - getNumber(first.id)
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
              <strong>#{loan.id}</strong>
            </td>

            <td>
              <PlanInformation loan={loan} />
            </td>

            <td>
              {getEngineerName(loan, engineers)}
            </td>

            <td>
              {formatDate(loan.due_at)}
            </td>

            <td>
              <StatusIndicator
                status={getLoanStatus(loan, currentTime)}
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
    .sort((first, second) => {
      const firstTime = getTimestamp(
        getReturnDate(first)
      );

      const secondTime = getTimestamp(
        getReturnDate(second)
      );

      if (firstTime === null && secondTime === null) {
        return 0;
      }

      if (firstTime === null) {
        return 1;
      }

      if (secondTime === null) {
        return -1;
      }

      return secondTime - firstTime;
    })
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
  {
    id: "profile",
    title: "Mi perfil",
    description:
      "Consulta tu cuenta y permisos de acceso.",
    icon: "♙",
    color: "#475569",
    background: "#f1f5f9",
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
    ? [...OPERATIONAL_ACTIONS, INVENTORY_ACTION]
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
            onClick={() => onNavigate(action.id)}
            style={{
              borderTop: `3px solid ${action.color}`,
              textAlign: "left",
              cursor: "pointer",
              minHeight: "110px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                color: action.color,
                backgroundColor: action.background,
              }}
            >
              {action.icon}
            </span>

            <div>
              <strong>{action.title}</strong>
              <p>{action.description}</p>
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
  if (overdueCount === 0 && unknownCount === 0) {
    return (
      <section
        className="pa-panel"
        style={{
          borderLeft: "4px solid #15803d",
          backgroundColor: "#f0fdf4",
        }}
      >
        <h2 style={{ color: COLORS.success }}>
          ✓ Sin préstamos vencidos
        </h2>

        <p>
          Actualmente no hay documentos pendientes
          fuera del plazo establecido.
        </p>
      </section>
    );
  }

  const hasOverdue = overdueCount > 0;

  const color = hasOverdue
    ? COLORS.danger
    : COLORS.warning;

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
        Préstamos que requieren atención
      </h2>

      {hasOverdue && (
        <p>
          Hay <strong>{overdueCount}</strong>{" "}
          préstamos vencidos pendientes de devolución.
        </p>
      )}

      {unknownCount > 0 && (
        <p>
          Hay {unknownCount} préstamos pendientes
          cuya fecha de vencimiento no se pudo verificar.
        </p>
      )}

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
// REUSABLE INDICATOR GRID
// =====================================================

function IndicatorGrid({ indicators, label }) {
  return (
    <section
      className="pa-stats-grid"
      aria-label={label}
    >
      {indicators.map((indicator) => (
        <StatCard
          key={indicator.title}
          title={indicator.title}
          value={indicator.value}
          description={indicator.description}
          icon={indicator.icon}
          unit={indicator.unit}
          variant={indicator.variant}
        />
      ))}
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
  onRefresh,
}) {
  const plans = getRecords(data.plans);
  const categories = getRecords(data.categories);

  const engineers = canOperate
    ? getRecords(data.engineers)
    : [];

  const loans = canOperate
    ? getRecords(data.loans)
    : [];

  // ===================================================
  // DASHBOARD STATE
  // ===================================================

  const [currentTime, setCurrentTime] = useState(
    () => Date.now()
  );

  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");

  const refreshRef = useRef(false);

  // ===================================================
  // AUTOMATIC TIME SYNCHRONIZATION
  // ===================================================

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, REFRESH_INTERVAL);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  // ===================================================
  // INVENTORY STATISTICS
  // ===================================================

  const inventory = calculateInventory(plans);

  // ===================================================
  // OPERATIONAL STATISTICS
  // ===================================================

  const activeLoans = loans.filter(
    (loan) => !isReturned(loan)
  );

  const overdueLoans = activeLoans.filter(
    (loan) => isOverdue(loan, currentTime)
  );

  const unknownDueDates = activeLoans.filter(
    (loan) => getTimestamp(loan.due_at) === null
  );

  const returnedLoans = loans.filter(isReturned);

  const activeEngineers = engineers.filter(
    isActiveRecord
  );

  const today = getDateKey(currentTime);

  const todayReturns = returnedLoans.filter(
    (loan) =>
      getDateKey(getReturnDate(loan)) === today
  );

  const todayLoans = loans.filter(
    (loan) =>
      getDateKey(loan.loaned_at) === today
  );

  // ===================================================
  // PUBLIC INVENTORY INDICATORS
  // ===================================================

  const inventoryIndicators = [
    {
      title: "Planos registrados",
      value: inventory.activePlans.length,
      description: "Referencias activas",
      icon: "▤",
      variant: "info",
    },
    {
      title: "Unidades totales",
      value: inventory.totalUnits,
      description: "Inventario documental activo",
      icon: "▦",
      variant: "neutral",
    },
    {
      title: "Unidades disponibles",
      value: inventory.availableUnits,
      description: "Disponibles para préstamo",
      icon: "✓",
      variant:
        inventory.availableUnits > 0
          ? "success"
          : "warning",
    },
    {
      title: "Unidades no disponibles",
      value: inventory.unavailableUnits,
      description:
        "Unidades de planos activos no disponibles",
      icon: "⇄",
      variant:
        inventory.unavailableUnits > 0
          ? "warning"
          : "success",
    },
    {
      title: "Categorías",
      value: categories.length,
      description: "Clasificaciones documentales",
      icon: "▣",
      variant: "info",
    },
    {
      title: "Disponibilidad",
      value: inventory.availabilityPercentage,
      unit: "%",
      description: "Porcentaje del inventario activo",
      icon: "%",
      variant: getAvailabilityVariant(
        inventory.availabilityPercentage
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
      description: "Ingenieros habilitados",
      icon: "♙",
      variant: "info",
    },
    {
      title: "Préstamos pendientes",
      value: activeLoans.length,
      description: "Pendientes de devolución",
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
      description: "Total de préstamos devueltos",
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
  // DASHBOARD REFRESH HANDLER
  // ===================================================

  async function refreshDashboard() {
    if (
      refreshRef.current ||
      typeof onRefresh !== "function"
    ) {
      return;
    }

    refreshRef.current = true;

    setRefreshing(true);
    setRefreshError("");

    try {
      await onRefresh();

      setCurrentTime(Date.now());
    } catch (error) {
      setRefreshError(
        getErrorMessage(
          error,
          "No fue posible actualizar el panel."
        )
      );
    } finally {
      refreshRef.current = false;

      setRefreshing(false);
    }
  }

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
              Bienvenido, {user.name || user.email}
            </small>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate("catalog")}
        >
          {canManagePlans
            ? "Administrar inventario →"
            : "Explorar planos →"}
        </button>
      </section>

      {/* Dashboard refresh notifications */}

      {refreshError && (
        <ErrorMessage
          message={refreshError}
          onRetry={refreshDashboard}
          onDismiss={() => setRefreshError("")}
          loading={refreshing}
        />
      )}

      {/* Public inventory summary */}

      <SectionHeader
        title="Resumen del inventario"
        description="Indicadores de disponibilidad documental."
        actionLabel={
          refreshing
            ? "Actualizando..."
            : "Actualizar información"
        }
        onAction={
          typeof onRefresh === "function"
            ? refreshDashboard
            : undefined
        }
        disabled={refreshing}
      />

      <IndicatorGrid
        indicators={inventoryIndicators}
        label="Indicadores de inventario"
      />

      {/* Authorized operational information */}

      {canOperate && (
        <>
          <SectionHeader
            title="Resumen operativo"
            description="Seguimiento de préstamos, devoluciones e ingenieros."
          />

          <IndicatorGrid
            indicators={operationalIndicators}
            label="Indicadores operativos"
          />

          {/* Loan expiration alerts */}

          <OperationalAlert
            overdueCount={overdueLoans.length}
            unknownCount={unknownDueDates.length}
            onNavigate={onNavigate}
          />

          {/* Authorized quick actions */}

          <QuickActions
            canManagePlans={canManagePlans}
            onNavigate={onNavigate}
          />

          {/* Recent loan transactions */}

          <RecentLoans
            loans={loans}
            engineers={engineers}
            currentTime={currentTime}
            onNavigate={() => onNavigate("loans")}
          />

          {/* Recent return transactions */}

          <RecentReturns
            loans={loans}
            engineers={engineers}
            onNavigate={() => onNavigate("returns")}
          />
        </>
      )}

      {/* Reports and analytics access */}

      <section className="pa-panel">
        <SectionHeader
          title="Reportes y estadísticas"
          description="Consulta los indicadores de inventario, los planos más solicitados y los reportes disponibles para tu perfil."
          actionLabel="Ver reportes →"
          onAction={() => onNavigate("reports")}
        />
      </section>

      {/* Read-only inventory preview */}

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

function Categories({ categories, plans }) {
  return (
    <section className="pa-panel">
      <div className="pa-catalog__heading">
        <div>
          <h2>Categorías registradas</h2>

          <p>
            Clasificación de los documentos de ingeniería.
          </p>
        </div>

        <span>
          {categories.length} categorías
        </span>
      </div>

      {/* Category inventory cards */}

      <div className="pa-category-grid">
        {categories.map((category) => {
          const categoryPlans = plans.filter(
            (plan) =>
              isActiveRecord(plan) &&
              String(plan.category_id) ===
                String(category.id)
          );

          const inventory = calculateInventory(
            categoryPlans
          );

          const percentage =
            inventory.availabilityPercentage;

          return (
            <div
              className="pa-category-tile"
              key={category.id}
              style={{
                borderTop: "3px solid #2563eb",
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
                  {categoryPlans.length} planos activos
                </p>

                <small>
                  {inventory.availableUnits}
                  {" de "}
                  {inventory.totalUnits}
                  {" unidades disponibles"}
                </small>

                {/* Category availability indicator */}

                {percentage !== null && (
                  <progress
                    value={percentage}
                    max={100}
                    aria-label={`Disponibilidad de ${category.name}`}
                    style={{
                      display: "block",
                      width: "100%",
                      height: "10px",
                      marginTop: "12px",
                      accentColor:
                        percentage >= 80
                          ? COLORS.success
                          : percentage >= 40
                            ? COLORS.warning
                            : COLORS.danger,
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty category state */}

      {categories.length === 0 && (
        <p role="status">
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
  onSessionExpired,
  onRefresh,
}) {
  // ===================================================
  // FORM STATE
  // ===================================================

  const [form, setForm] = useState({
    ...EMPTY_PLAN,
  });

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  const [refreshRequired, setRefreshRequired] =
    useState(false);

  const savingRef = useRef(false);

  // ===================================================
  // FORM FIELD CHANGE HANDLER
  // ===================================================

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setError("");
  }

  // ===================================================
  // INVENTORY SYNCHRONIZATION
  // ===================================================

  async function synchronizeInventory() {
    if (
      savingRef.current ||
      typeof onRefresh !== "function"
    ) {
      return;
    }

    savingRef.current = true;

    setSaving(true);
    setError("");

    try {
      await onRefresh();

      setRefreshRequired(false);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "No fue posible sincronizar el inventario."
        )
      );
    } finally {
      savingRef.current = false;

      setSaving(false);
    }
  }

  // ===================================================
  // PLAN REGISTRATION HANDLER
  // ===================================================

  async function handleSubmit(event) {
    event.preventDefault();

    // Prevent concurrent submissions.

    if (
      savingRef.current ||
      refreshRequired
    ) {
      return;
    }

    savingRef.current = true;

    setSaving(true);
    setError("");

    const currentToken = getToken();

    let requestStarted = false;

    try {
      // Validate the authentication session.

      if (!currentToken) {
        onSessionExpired?.();

        return;
      }

      // Normalize the request payload.

      const payload = {
        code: form.code.trim(),

        title: form.title.trim(),

        description:
          form.description.trim() || null,

        category_id: Number(form.category_id),

        total_units: Number(form.total_units),
      };

      // ===============================================
      // REQUIRED FIELD VALIDATION
      // ===============================================

      if (!payload.code || !payload.title) {
        throw new Error(
          "El código y el nombre son obligatorios."
        );
      }

      // ===============================================
      // PLAN CODE VALIDATION
      // ===============================================

      if (payload.code.length > 60) {
        throw new Error(
          "El código no puede superar los 60 caracteres."
        );
      }

      // ===============================================
      // PLAN TITLE VALIDATION
      // ===============================================

      if (payload.title.length > 200) {
        throw new Error(
          "El nombre no puede superar los 200 caracteres."
        );
      }

      // ===============================================
      // CATEGORY VALIDATION
      // ===============================================

      if (
        !Number.isSafeInteger(payload.category_id) ||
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

      // ===============================================
      // INVENTORY QUANTITY VALIDATION
      // ===============================================

      if (
        String(form.total_units).trim() === "" ||
        !Number.isSafeInteger(payload.total_units) ||
        payload.total_units < 0
      ) {
        throw new Error(
          "Ingresa una cantidad de unidades válida."
        );
      }

      // ===============================================
      // API REQUEST
      // ===============================================

      requestStarted = true;

      const result = await apiRequest("/plans", {
        method: "POST",

        body: JSON.stringify(payload),
      });

      // Ignore responses from a previous session.

      if (currentToken !== getToken()) {
        return;
      }

      // Validate the server response.

      if (!result?.data?.id) {
        throw new Error(
          "El servidor no confirmó el registro del plano."
        );
      }

      // Notify the parent application.

      await onCreated(result.data);
    } catch (err) {
      // Ignore errors from a previous session.

      if (currentToken !== getToken()) {
        return;
      }

      // Handle expired authentication.

      if (isAuthenticationError(err)) {
        onSessionExpired?.();

        return;
      }

      const status = Number(err?.status || 0);

      // Require synchronization when the operation
      // outcome cannot be safely confirmed.

      if (
        requestStarted &&
        (
          status === 0 ||
          status === 408 ||
          status === 409 ||
          status >= 500
        )
      ) {
        setRefreshRequired(true);
      }

      setError(
        getErrorMessage(
          err,
          "No fue posible registrar el plano."
        )
      );
    } finally {
      savingRef.current = false;

      setSaving(false);
    }
  }

  // ===================================================
  // PLAN REGISTRATION INTERFACE
  // ===================================================

  return (
    <section
      className="pa-panel pa-create-panel"
      aria-busy={saving}
    >
      {/* Form heading */}

      <div className="pa-form-heading">
        <h2>Registrar nuevo plano</h2>

        <p>
          Completa la información del nuevo documento.
        </p>
      </div>

      {/* Inventory synchronization warning */}

      {refreshRequired && (
        <div
          role="alert"
          style={{
            padding: "16px",
            borderRadius: "10px",
            backgroundColor: "#fffbeb",
            color: COLORS.warning,
            marginBottom: "16px",
          }}
        >
          <p>
            No se pudo confirmar el estado de la operación.
            Actualiza el inventario y verifica si el plano
            ya existe antes de volver a registrarlo.
          </p>

          <button
            type="button"
            className="pa-secondary-button"
            disabled={saving}
            onClick={synchronizeInventory}
          >
            {saving
              ? "Actualizando..."
              : "Sincronizar inventario"}
          </button>
        </div>
      )}

      {/* Plan registration form */}

      <form
        className="pa-create-form"
        onSubmit={handleSubmit}
      >
        {/* Plan code */}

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

        {/* Plan title */}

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

        {/* Document category */}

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

        {/* Inventory quantity */}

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

        {/* Optional plan description */}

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

        {/* Category availability validation */}

        {categories.length === 0 && (
          <p
            className="pa-create-error pa-create-full"
            role="status"
          >
            No hay categorías disponibles para registrar
            un plano.
          </p>
        )}

        {/* Form validation and API errors */}

        {error && (
          <p
            className="pa-create-error pa-create-full"
            role="alert"
          >
            {error}
          </p>
        )}

        {/* Form actions */}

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
              refreshRequired ||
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
// =====================================================

function Sidebar({
  menu,
  currentPage,
  roleName,
  role,
  disabled,
  onNavigate,
}) {
  // Resolve the visual identity of the current role.

  const brandColor = getRoleColor({ role });

  return (
    <aside className="pa-sidebar">
      {/* Application branding */}

      <div className="pa-brand">
        <div
          className="pa-brand-icon"
          aria-hidden="true"
          style={{
            backgroundColor: brandColor,
          }}
        >
          ▤
        </div>

        <div>
          <strong>Plans Archive</strong>

          <small>Gestión documental</small>
        </div>
      </div>

      {/* Role-based navigation */}

      <NavigationMenu
        items={menu}
        active={currentPage.id}
        onChange={onNavigate}
        disabled={disabled}
        role={role}
      />

      {/* Sidebar footer */}

      <div className="pa-sidebar-bottom">
        <strong>Plans Archive</strong>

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
  onNavigate,
}) {
  // ===================================================
  // ACCOUNT VISUAL CONFIGURATION
  // ===================================================

  const isOperator =
    user?.role === "operator";

  const isEngineer =
    isEngineerAccount(user);

  const accountColor =
    getRoleColor(user);

  const accountBackground =
    isEngineer
      ? "#ede9fe"
      : isOperator
        ? "#ccfbf1"
        : "#dbeafe";

  // Generate the account avatar initial.

  const initial =
    String(user?.name || user?.email || "U")
      .trim()
      .charAt(0)
      .toUpperCase() || "U";

  // ===================================================
  // ACCOUNT INTERFACE
  // ===================================================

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
          {/* Authenticated account information */}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              minWidth: 0,
            }}
          >
            {/* Account avatar */}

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
                backgroundColor: accountBackground,
                color: accountColor,
                fontSize: "16px",
                fontWeight: 700,
              }}
            >
              {initial}
            </span>

            {/* Account name and role */}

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

          {/* Authorized personal profile access */}

          {canAccessProfile(user) && (
            <button
              type="button"
              className="pa-secondary-button"
              onClick={() =>
                onNavigate("profile")
              }
              disabled={loggingOut}
            >
              Mi perfil
            </button>
          )}

          {/* Authentication logout action */}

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
          {/* Public visitor indicator */}

          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 12px",
              borderRadius: "20px",
              backgroundColor: "#f1f5f9",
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
                backgroundColor: COLORS.neutral,
              }}
            />

            Visitante
          </span>

          {/* Authentication login action */}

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
// =====================================================

function Topbar({
  currentPage,
  user,
  roleName,
  loggingOut,
  onLogin,
  onLogout,
  onNavigate,
}) {
  return (
    <div
      className="pa-topbar"
      style={{
        display: "block",
        width: "100%",
        padding: "24px 24px 0",
        backgroundColor: "transparent",
        border: "none",
        boxShadow: "none",
        boxSizing: "border-box",
        minWidth: 0,
      }}
    >
      {/* Dynamic page header */}

      <PageHeader
        title={currentPage.name}
        subtitle={currentPage.description}
        eyebrow={currentPage.eyebrow}
        icon={currentPage.icon}
        variant={
          currentPage.variant || "default"
        }
        headingLevel={1}
        actions={
          <AccountActions
            user={user}
            roleName={roleName}
            loggingOut={loggingOut}
            onLogin={onLogin}
            onLogout={onLogout}
            onNavigate={onNavigate}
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
  loading = false,
}) {
  return (
    <section
      className="pa-panel"
      aria-busy={loading}
    >
      {/* Application error heading */}

      <h2>
        Información no disponible
      </h2>

      <p>
        No fue posible cargar los datos necesarios
        para mostrar esta vista.
      </p>

      {/* Application data retry action */}

      <button
        type="button"
        className="pa-primary-button"
        onClick={onRetry}
        disabled={loading}
      >
        {loading
          ? "Cargando..."
          : "Intentar nuevamente"}
      </button>
    </section>
  );
}

// =====================================================
// SESSION RECOVERY COMPONENT
// =====================================================

function SessionRecovery({
  error,
  onRetry,
  onContinue,
}) {
  return (
    <div className="pa-login-page">
      <section
        className="pa-panel"
        style={{
          width: "min(100%, 480px)",
          margin: "auto",
        }}
      >
        {/* Session recovery heading */}

        <h2>
          No fue posible verificar la sesión
        </h2>

        <p>
          Comprueba la conexión con el servidor.
          Tu sesión no se eliminará automáticamente
          por un fallo temporal de comunicación.
        </p>

        {/* Session verification error */}

        <ErrorMessage
          message={error}
        />

        {/* Session recovery actions */}

        <div className="pa-form-actions">
          <button
            type="button"
            className="pa-primary-button"
            onClick={onRetry}
          >
            Reintentar conexión
          </button>

          <button
            type="button"
            className="pa-secondary-button"
            onClick={onContinue}
          >
            Continuar como visitante
          </button>
        </div>
      </section>
    </div>
  );
}
// =====================================================
// PLANS ARCHIVE
// MAIN APPLICATION COMPONENT
// =====================================================

export default function App() {
  // ===================================================
  // AUTHENTICATION STATE
  // ===================================================

  const [user, setUser] = useState(null);

  const [restoringSession, setRestoringSession] =
    useState(() => Boolean(getToken()));

  const [sessionError, setSessionError] = useState("");

  const [sessionNotice, setSessionNotice] = useState("");

  const [sessionRevision, setSessionRevision] =
    useState(0);

  const [showLogin, setShowLogin] = useState(false);

  const [loggingOut, setLoggingOut] = useState(false);

  // ===================================================
  // NAVIGATION STATE
  // ===================================================

  const [page, setPage] = useState("dashboard");

  // ===================================================
  // APPLICATION DATA STATE
  // ===================================================

  const [data, setData] = useState(EMPTY_DATA);

  const [loading, setLoading] = useState(true);

  const [dataReady, setDataReady] = useState(false);

  const [error, setError] = useState("");

  const [revision, setRevision] = useState(0);

  // ===================================================
  // INTERFACE STATE
  // ===================================================

  const [showPlanForm, setShowPlanForm] =
    useState(false);

  const [successMessage, setSuccessMessage] =
    useState("");

  // ===================================================
  // REQUEST LIFECYCLE REFERENCES
  // ===================================================

  const requestRef = useRef(null);

  const requestVersionRef = useRef(0);

  const logoutRef = useRef(false);

  // ===================================================
  // ROLE-BASED PERMISSIONS
  // ===================================================

  const authenticated = Boolean(user);

  const isAdmin = user?.role === "admin";

  const isOperator = user?.role === "operator";

  const isEngineer = isEngineerAccount(user);

  const canManagePlans = isAdmin;

  const canOperate = canOperateSystem(user);

  const roleName = getRoleName(user);

  // ===================================================
  // RESTORE AUTHENTICATION SESSION
  // ===================================================

  useEffect(() => {
    const currentToken = getToken();

    if (!currentToken) {
      return;
    }

    let active = true;

    getCurrentUser()
      .then((authenticatedUser) => {
        // Ignore responses from inactive sessions.

        if (
          !active ||
          currentToken !== getToken()
        ) {
          return;
        }

        // Validate the authenticated account.

        if (
          !isValidUser(authenticatedUser) ||
          !canAccessProfile(authenticatedUser)
        ) {
          throw new Error(
            "El servidor no devolvió una sesión autorizada."
          );
        }

        setUser(authenticatedUser);

        setSessionError("");

        setSessionNotice("");
      })
      .catch((err) => {
        if (
          !active ||
          currentToken !== getToken()
        ) {
          return;
        }

        setUser(null);

        // Handle expired or unauthorized sessions.

        if (
          isAuthenticationError(err) ||
          Number(err?.status) === 403
        ) {
          clearToken();

          setSessionError("");

          setSessionNotice(
            "Tu sesión ya no está autorizada. Inicia sesión nuevamente."
          );

          setShowLogin(true);

          return;
        }

        // Preserve the session during temporary
        // communication failures.

        setSessionError(
          getErrorMessage(
            err,
            "No fue posible verificar la sesión."
          )
        );
      })
      .finally(() => {
        if (active) {
          setRestoringSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, [sessionRevision]);

  // ===================================================
  // APPLICATION DATA SYNCHRONIZATION
  // ===================================================

  useEffect(() => {
    // Wait until authentication has been verified.

    if (
      restoringSession ||
      sessionError ||
      loggingOut
    ) {
      return;
    }

    const controller = new AbortController();

    const currentToken = getToken();

    const requestVersion =
      ++requestVersionRef.current;

    // Cancel previous application requests.

    requestRef.current?.abort();

    requestRef.current = controller;

    // Load public information and authorized
    // operational information.

    loadApplicationData(
      canOperate,
      controller.signal
    )
      .then((result) => {
        if (
          controller.signal.aborted ||
          requestVersion !== requestVersionRef.current ||
          currentToken !== getToken()
        ) {
          return;
        }

        setData(result);

        setDataReady(true);

        setError("");
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          requestVersion !== requestVersionRef.current ||
          currentToken !== getToken()
        ) {
          return;
        }

        // Clear private information when the
        // authentication session expires.

        if (
          isAuthenticationError(err) &&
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

          setError("");

          setSessionNotice(
            "Tu sesión ha expirado. Inicia sesión nuevamente."
          );

          setRevision(
            (current) => current + 1
          );

          return;
        }

        setError(
          getErrorMessage(
            err,
            "No fue posible cargar la información de Plans Archive."
          )
        );
      })
      .finally(() => {
        if (
          !controller.signal.aborted &&
          requestVersion === requestVersionRef.current &&
          currentToken === getToken()
        ) {
          setLoading(false);
        }

        if (
          requestRef.current === controller
        ) {
          requestRef.current = null;
        }
      });

    // Cancel pending requests when dependencies change.

    return () => {
      controller.abort();

      if (
        requestRef.current === controller
      ) {
        requestRef.current = null;
      }
    };
  }, [
    authenticated,
    canOperate,
    restoringSession,
    sessionError,
    loggingOut,
    revision,
  ]);

  // ===================================================
  // APPLICATION UNMOUNT CLEANUP
  // ===================================================

  useEffect(() => {
    return () => {
      requestRef.current?.abort();

      requestVersionRef.current += 1;
    };
  }, []);

  // ===================================================
  // REQUEST INVALIDATION
  // ===================================================

  function invalidateRequests() {
    requestVersionRef.current += 1;

    requestRef.current?.abort();

    requestRef.current = null;
  }

  // ===================================================
  // RESET AUTHENTICATION SESSION
  // ===================================================

  function resetSession({
    openLogin = false,
    notice = "",
  } = {}) {
    // Invalidate requests associated with the
    // previous authentication session.

    invalidateRequests();

    clearToken();

    // Reset authentication state.

    setUser(null);

    setSessionError("");

    setSessionNotice(notice);

    setRestoringSession(false);

    setShowLogin(openLogin);

    // Remove private application information.

    setData(EMPTY_DATA);

    setDataReady(false);

    setLoading(true);

    setError("");

    // Restore public navigation.

    setPage("dashboard");

    setShowPlanForm(false);

    setSuccessMessage("");

    // Reload public application information.

    setRevision(
      (current) => current + 1
    );
  }

  // ===================================================
  // EXPIRED SESSION HANDLER
  // ===================================================

  function handleSessionExpired() {
    resetSession({
      openLogin: true,

      notice:
        "Tu sesión ha expirado. Inicia sesión nuevamente.",
    });
  }

  // ===================================================
  // SESSION RECOVERY HANDLER
  // ===================================================

  function retrySession() {
    if (!getToken()) {
      resetSession({
        openLogin: true,
      });

      return;
    }

    setSessionError("");

    setRestoringSession(true);

    setSessionRevision(
      (current) => current + 1
    );
  }

  // ===================================================
  // PUBLIC ACCESS HANDLER
  // ===================================================

  function continueAsGuest() {
    resetSession();
  }

  // ===================================================
  // REFRESH APPLICATION DATA
  // ===================================================

  async function refreshData() {
    if (logoutRef.current) {
      throw new Error(
        "La sesión se está cerrando."
      );
    }

    const currentToken = getToken();

    // Verify that authenticated accounts still
    // have an authentication token.

    if (
      authenticated &&
      !currentToken
    ) {
      handleSessionExpired();

      throw new Error(
        "Tu sesión ha expirado."
      );
    }

    // Cancel previous synchronization requests.

    invalidateRequests();

    const controller = new AbortController();

    const requestVersion =
      ++requestVersionRef.current;

    requestRef.current = controller;

    setError("");

    try {
      // Validate the current authenticated account.

      if (authenticated) {
        const currentUser = await getCurrentUser();

        if (
          controller.signal.aborted ||
          requestVersion !== requestVersionRef.current ||
          currentToken !== getToken()
        ) {
          throw new Error(
            "La solicitud fue reemplazada por una actualización más reciente."
          );
        }

        if (
          !isValidUser(currentUser) ||
          !canAccessProfile(currentUser) ||
          Number(currentUser.id) !== Number(user.id) ||
          currentUser.role !== user.role
        ) {
          handleSessionExpired();

          throw new Error(
            "Los permisos de la cuenta han cambiado."
          );
        }
      }

      // Load data according to the current role.

      const result = await loadApplicationData(
        canOperate,
        controller.signal
      );

      // Prevent outdated responses from replacing
      // information belonging to a newer session.

      if (
        controller.signal.aborted ||
        requestVersion !== requestVersionRef.current ||
        currentToken !== getToken()
      ) {
        throw new Error(
          "La actualización fue reemplazada por una solicitud más reciente."
        );
      }

      setData(result);

      setDataReady(true);

      setLoading(false);

      return result;
    } catch (err) {
      const isCurrentRequest =
        !controller.signal.aborted &&
        requestVersion === requestVersionRef.current &&
        currentToken === getToken();

      if (isCurrentRequest) {
        if (
          currentToken &&
          (
            isAuthenticationError(err) ||
            Number(err?.status) === 403
          )
        ) {
          handleSessionExpired();
        } else {
          setError(
            getErrorMessage(
              err,
              "No fue posible actualizar la información."
            )
          );
        }
      }

      throw err;
    } finally {
      if (
        requestRef.current === controller
      ) {
        requestRef.current = null;
      }
    }
  }

  // ===================================================
  // RETRY APPLICATION DATA LOADING
  // ===================================================

  function retryLoad() {
    if (logoutRef.current) {
      return;
    }

    invalidateRequests();

    setLoading(true);

    setError("");

    setRevision(
      (current) => current + 1
    );
  }

  // ===================================================
  // ROLE-BASED APPLICATION NAVIGATION
  // ===================================================

  function navigate(nextPage) {
    const destination = MENU_ITEMS.find(
      (item) => item.id === nextPage
    );

    // Reject unknown destinations.

    if (
      !destination ||
      logoutRef.current
    ) {
      return;
    }

    // Validate the authentication token.

    if (
      authenticated &&
      !getToken()
    ) {
      handleSessionExpired();

      return;
    }

    // Verify role-based navigation permissions.

    if (
      !canAccessPage(destination, user)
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

    // Update the current application page.

    setPage(nextPage);

    setShowPlanForm(false);

    setSuccessMessage("");

    // Restore the scroll position.

    window.scrollTo({
      top: 0,
      behavior: "auto",
    });
  }

  // ===================================================
  // AUTHENTICATION LOGIN HANDLER
  // ===================================================

  function handleLogin(authenticatedUser) {
    // Validate the authenticated user and token.

    if (
      !isValidUser(authenticatedUser) ||
      !canAccessProfile(authenticatedUser) ||
      !getToken()
    ) {
      resetSession({
        openLogin: true,

        notice:
          "No fue posible establecer una sesión autorizada.",
      });

      return;
    }

    // Prevent requests from a previous session
    // from modifying the current application.

    invalidateRequests();

    // Initialize the authenticated session.

    setUser(authenticatedUser);

    setShowLogin(false);

    setRestoringSession(false);

    setSessionError("");

    setSessionNotice("");

    // Restore the role-based dashboard.

    setPage("dashboard");

    // Reset application information.

    setData(EMPTY_DATA);

    setDataReady(false);

    setLoading(true);

    setError("");

    // Reset interface state.

    setSuccessMessage("");

    setShowPlanForm(false);

    // Load information for the authenticated role.

    setRevision(
      (current) => current + 1
    );
  }

  // ===================================================
  // AUTHENTICATION LOGOUT HANDLER
  // ===================================================

  async function handleLogout() {
    // Prevent multiple logout requests.

    if (logoutRef.current) {
      return;
    }

    logoutRef.current = true;

    invalidateRequests();

    setLoggingOut(true);

    let logoutFailed = false;

    try {
      // Request server-side token revocation.

      await logout();
    } catch {
      logoutFailed = true;
    } finally {
      // Always remove local authentication data.

      resetSession({
        notice: logoutFailed
          ? "La sesión local se cerró, pero el servidor no confirmó la revocación del acceso."
          : "",
      });

      logoutRef.current = false;

      setLoggingOut(false);
    }
  }

  // ===================================================
  // PLAN REGISTRATION SUCCESS HANDLER
  // ===================================================

  async function handlePlanCreated(plan) {
    // Only administrators can register plans.

    if (
      !canManagePlans ||
      logoutRef.current ||
      !getToken()
    ) {
      return;
    }

    setShowPlanForm(false);

    setSuccessMessage(
      `El plano ${plan.code} se registró correctamente.`
    );

    try {
      await refreshData();
    } catch {
      // The plan was registered successfully.
      // Synchronization errors are handled separately.
    }
  }

  // ===================================================
  // DERIVED NAVIGATION CONFIGURATION
  // ===================================================

  const visibleMenu = getVisibleMenu(user);

  const currentPage =
    visibleMenu.find(
      (item) => item.id === page
    ) ||
    visibleMenu[0];

  // ===================================================
  // PERSONAL PROFILE PERMISSIONS
  // ===================================================

  const isProfilePage =
    currentPage.id === "profile" &&
    canAccessProfile(user);

  // ===================================================
  // PERSONAL ENGINEER MODULES
  // ===================================================

  const isPersonalEngineerPage =
    isEngineer &&
    [
      "dashboard",
      "loans",
      "returns",
    ].includes(currentPage.id);

  // ===================================================
  // AUTHENTICATION LOADING SCREEN
  // ===================================================

  if (restoringSession) {
    return (
      <div className="pa-login-page">
        <LoadingState
          message="Verificando sesión..."
          description="Comprobando los permisos de acceso."
        />
      </div>
    );
  }

  // ===================================================
  // AUTHENTICATION RECOVERY SCREEN
  // ===================================================

  if (sessionError && !user) {
    return (
      <SessionRecovery
        error={sessionError}
        onRetry={retrySession}
        onContinue={continueAsGuest}
      />
    );
  }

  // ===================================================
  // AUTHENTICATION LOGIN SCREEN
  // ===================================================

  if (showLogin && !user) {
    return (
      <div className="pa-login-page">
        {/* Return to public dashboard */}

        <button
          type="button"
          className="pa-back-button"
          onClick={() => {
            setShowLogin(false);
          }}
        >
          ← Volver al panel
        </button>

        <div
          style={{
            width: "100%",
            maxWidth: "480px",
            margin: "auto",
          }}
        >
          {/* Authentication notifications */}

          {sessionNotice && (
            <ErrorMessage
              message={sessionNotice}
              variant="warning"
              onDismiss={() =>
                setSessionNotice("")
              }
            />
          )}

          {/* Login component */}

          <Login
            onLogin={handleLogin}
          />
        </div>
      </div>
    );
  }

  // ===================================================
  // MAIN APPLICATION INTERFACE
  // ===================================================

  return (
    <div className="pa-app">
      {/* Application sidebar */}

      <Sidebar
        menu={visibleMenu}
        currentPage={currentPage}
        roleName={roleName}
        role={user?.role || "guest"}
        disabled={loggingOut}
        onNavigate={navigate}
      />

      {/* Main application content */}

      <main className="pa-main">
        {/* Application header and account actions */}

        <Topbar
          currentPage={currentPage}
          user={user}
          roleName={roleName}
          loggingOut={loggingOut}
          onLogin={() =>
            setShowLogin(true)
          }
          onLogout={handleLogout}
          onNavigate={navigate}
        />

        <div className="pa-main-content">
          {/* ========================================= */}
          {/* AUTHENTICATION NOTIFICATIONS              */}
          {/* ========================================= */}

          {sessionNotice && (
            <ErrorMessage
              message={sessionNotice}
              variant="warning"
              onDismiss={() =>
                setSessionNotice("")
              }
            />
          )}

          {/* ========================================= */}
          {/* APPLICATION DATA ERRORS                   */}
          {/* ========================================= */}

          {error &&
            !isProfilePage &&
            !isPersonalEngineerPage && (
              <ErrorMessage
                message={error}
                onRetry={retryLoad}
                onDismiss={() =>
                  setError("")
                }
                loading={loading}
              />
            )}

          {/* ========================================= */}
          {/* SUCCESS NOTIFICATIONS                     */}
          {/* ========================================= */}

          {successMessage && (
            <div
              className="pa-success-message"
              role="status"
            >
              ✓ {successMessage}
            </div>
          )}

          {/* ========================================= */}
          {/* ROLE-BASED APPLICATION CONTENT            */}
          {/* ========================================= */}

          {loggingOut ? (
            // Authentication logout loading state.

            <LoadingState
              message="Cerrando sesión..."
              description="Finalizando el acceso al sistema."
            />
          ) : isProfilePage ? (
            // Personal account profile.
            // Available to all authenticated roles.

            <UserProfile
              key={`profile-${user.id}`}
              user={user}
              onNavigate={navigate}
              onLogout={handleLogout}
              loggingOut={loggingOut}
            />
          ) : isPersonalEngineerPage ? (
            // =======================================
            // PERSONAL ENGINEER PORTAL
            // =======================================

            <>
              {/* Personal engineer dashboard */}

              {currentPage.id === "dashboard" && (
                <EngineerDashboard
                  key={`engineer-dashboard-${user.id}`}
                  onNavigate={navigate}
                />
              )}

              {/* Personal engineer loan history */}

              {currentPage.id === "loans" && (
                <EngineerLoans
                  key={`engineer-loans-${user.id}`}
                />
              )}

              {/* Personal engineer return history */}

              {currentPage.id === "returns" && (
                <EngineerReturns
                  key={`engineer-returns-${user.id}`}
                />
              )}
            </>
          ) : loading ? (
            // Application data loading state.

            <LoadingState
              message="Cargando información..."
              description="Consultando los datos de Plans Archive."
            />
          ) : !dataReady ? (
            // Application data recovery state.

            <ApplicationError
              onRetry={retryLoad}
              loading={loading}
            />
          ) : (
            <>
              {/* ===================================== */}
              {/* ADMINISTRATIVE AND PUBLIC DASHBOARDS  */}
              {/* ===================================== */}

              {currentPage.id === "dashboard" && (
                isOperator ? (
                  // Operational staff dashboard.

                  <OperatorDashboard
                    user={user}
                    data={data}
                    onNavigate={navigate}
                    onRefresh={refreshData}
                  />
                ) : (
                  // Administrative or public dashboard.

                  <Dashboard
                    user={user}
                    data={data}
                    canOperate={canOperate}
                    canManagePlans={canManagePlans}
                    onNavigate={navigate}
                    onRefresh={refreshData}
                  />
                )
              )}

              {/* ===================================== */}
              {/* PLAN INVENTORY CATALOG                */}
              {/* ===================================== */}

              {currentPage.id === "catalog" && (
                <>
                  {/* Inventory actions */}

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

                    {/* Administrator-only action */}

                    {canManagePlans && (
                      <button
                        type="button"
                        className="pa-primary-button"
                        aria-expanded={showPlanForm}
                        onClick={() => {
                          setSuccessMessage("");

                          setShowPlanForm(
                            (current) => !current
                          );
                        }}
                      >
                        {showPlanForm
                          ? "Cerrar formulario"
                          : "+ Nuevo plano"}
                      </button>
                    )}
                  </div>

                  {/* Administrator-only registration form */}

                  {showPlanForm &&
                    canManagePlans && (
                      <PlanForm
                        categories={data.categories}
                        onCancel={() =>
                          setShowPlanForm(false)
                        }
                        onCreated={handlePlanCreated}
                        onSessionExpired={
                          handleSessionExpired
                        }
                        onRefresh={refreshData}
                      />
                    )}

                  {/* Public and administrative catalog */}

                  <PlanCatalog
                    plans={data.plans}
                    categories={data.categories}
                    canManagePlans={canManagePlans}
                    onRefresh={refreshData}
                  />
                </>
              )}

              {/* ===================================== */}
              {/* DOCUMENT CATEGORIES                   */}
              {/* ===================================== */}

              {currentPage.id === "categories" && (
                <Categories
                  categories={data.categories}
                  plans={data.plans}
                />
              )}

              {/* ===================================== */}
              {/* ENGINEER MANAGEMENT                   */}
              {/* ADMINISTRATORS AND OPERATORS ONLY     */}
              {/* ===================================== */}

              {currentPage.id === "engineers" &&
                canOperate && (
                  <Engineers
                    engineers={data.engineers}
                    canOperate={canOperate}
                    onRefresh={refreshData}
                  />
                )}

              {/* ===================================== */}
              {/* OPERATIONAL LOAN MANAGEMENT           */}
              {/* ADMINISTRATORS AND OPERATORS ONLY     */}
              {/* ===================================== */}

              {currentPage.id === "loans" &&
                canOperate && (
                  <Loans
                    plans={data.plans}
                    engineers={data.engineers}
                    loans={data.loans}
                    canOperate={canOperate}
                    onRefresh={refreshData}
                  />
                )}

              {/* ===================================== */}
              {/* OPERATIONAL RETURN MANAGEMENT         */}
              {/* ADMINISTRATORS AND OPERATORS ONLY     */}
              {/* ===================================== */}

              {currentPage.id === "returns" &&
                canOperate && (
                  <Returns
                    loans={data.loans}
                    engineers={data.engineers}
                    canOperate={canOperate}
                    onRefresh={refreshData}
                  />
                )}

              {/* ===================================== */}
              {/* REPORTS AND ANALYTICS                 */}
              {/* ===================================== */}

              {currentPage.id === "reports" && (
                <Reports
                  report={data.report}
                  plans={data.plans}
                  categories={data.categories}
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
                  authenticated={canOperate}
                  onRefresh={refreshData}
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}