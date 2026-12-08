import { useEffect, useState } from "react";

import Login from "./components/Login";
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
  },
  {
    id: "catalog",
    name: "Catálogo de planos",
    icon: "▤",
    private: false,
  },
  {
    id: "categories",
    name: "Categorías",
    icon: "▣",
    private: false,
  },
  {
    id: "engineers",
    name: "Ingenieros",
    icon: "♙",
    private: true,
  },
  {
    id: "loans",
    name: "Préstamos",
    icon: "⇄",
    private: true,
  },
  {
    id: "returns",
    name: "Devoluciones",
    icon: "↶",
    private: true,
  },
  {
    id: "reports",
    name: "Reportes",
    icon: "▥",
    private: false,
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

// =====================================================
// BUSINESS HELPERS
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

function isOverdue(loan, currentTime) {
  const dueDate = getTimestamp(loan.due_at);

  return (
    !isReturned(loan) &&
    dueDate !== null &&
    dueDate < currentTime
  );
}

function formatDate(value) {
  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "—";
  }

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TIME_ZONE,
  }).format(new Date(timestamp));
}

function getDateKey(value) {
  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIME_ZONE,
  }).formatToParts(new Date(timestamp));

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

function getLoanStatus(loan, currentTime) {
  if (isReturned(loan)) {
    return "Devuelto";
  }

  if (getTimestamp(loan.due_at) === null) {
    return "Sin fecha verificable";
  }

  if (isOverdue(loan, currentTime)) {
    return "Vencido";
  }

  return "Activo";
}

function getNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
}

// =====================================================
// STATISTICAL INDICATOR HELPERS
// =====================================================

function getAvailabilityVariant(percentage) {
  if (
    percentage === null ||
    !Number.isFinite(Number(percentage))
  ) {
    return "neutral";
  }

  if (Number(percentage) >= 80) {
    return "success";
  }

  if (Number(percentage) >= 40) {
    return "warning";
  }

  return "danger";
}

// =====================================================
// APPLICATION DATA SERVICE
// =====================================================

async function loadApplicationData(
  authenticated,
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
    fetchCollection("/plans", options),

    apiRequest("/categories", options),

    apiRequest(
      "/reports/most-requested-plans?limit=10",
      options
    ),

    authenticated
      ? fetchCollection("/engineers", options)
      : Promise.resolve([]),

    authenticated
      ? fetchCollection("/loans", options)
      : Promise.resolve([]),
  ]);

  return {
    plans: Array.isArray(plans) ? plans : [],

    categories: Array.isArray(categoriesResult?.data)
      ? categoriesResult.data
      : [],

    engineers: Array.isArray(engineers)
      ? engineers
      : [],

    loans: Array.isArray(loans) ? loans : [],

    report: Array.isArray(reportResult?.data)
      ? reportResult.data
      : [],
  };
}

// =====================================================
// RECENT LOANS COMPONENT
// =====================================================

function RecentLoans({
  loans,
  currentTime,
  onNavigate,
}) {
  const recentLoans = [...loans]
    .sort(
      (first, second) =>
        Number(second.id) - Number(first.id)
    )
    .slice(0, 5);

  return (
    <section className="pa-panel">
      <div className="pa-catalog__heading">
        <div>
          <h2>Préstamos recientes</h2>

          <p>
            Últimos movimientos registrados en el sistema.
          </p>
        </div>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={onNavigate}
        >
          Ver todos
        </button>
      </div>

      <div className="pa-catalog__table-wrap">
        <table className="pa-catalog__table">
          <thead>
            <tr>
              <th>Préstamo</th>
              <th>Plano</th>
              <th>Ingeniero</th>
              <th>Vencimiento</th>
              <th>Estado</th>
            </tr>
          </thead>

          <tbody>
            {recentLoans.map((loan) => {
              const status = getLoanStatus(
                loan,
                currentTime
              );

              return (
                <tr key={loan.id}>
                  <td>
                    <strong>#{loan.id}</strong>
                  </td>

                  <td>
                    <strong>
                      {loan.plan_code_snapshot ||
                        loan.plan?.code ||
                        "—"}
                    </strong>
                  </td>

                  <td>
                    {loan.engineer?.full_name || "—"}
                  </td>

                  <td>
                    {formatDate(loan.due_at)}
                  </td>

                  <td>
                    <span
                      className={
                        status === "Vencido" ||
                        status === "Sin fecha verificable"
                          ? "pa-catalog__status is-unavailable"
                          : "pa-catalog__status is-available"
                      }
                    >
                      {status}
                    </span>
                  </td>
                </tr>
              );
            })}

            {recentLoans.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="pa-catalog__empty"
                >
                  No hay préstamos registrados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// =====================================================
// RECENT RETURNS COMPONENT
// =====================================================

function RecentReturns({ loans, onNavigate }) {
  const recentReturns = loans
    .filter(isReturned)
    .sort(
      (first, second) =>
        (getTimestamp(getReturnDate(second)) ?? 0) -
        (getTimestamp(getReturnDate(first)) ?? 0)
    )
    .slice(0, 5);

  return (
    <section className="pa-panel">
      <div className="pa-catalog__heading">
        <div>
          <h2>Devoluciones recientes</h2>

          <p>
            Últimas entregas de planos registradas
            en el sistema.
          </p>
        </div>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={onNavigate}
        >
          Ver devoluciones
        </button>
      </div>

      <div className="pa-catalog__table-wrap">
        <table className="pa-catalog__table">
          <thead>
            <tr>
              <th>Préstamo</th>
              <th>Plano</th>
              <th>Ingeniero</th>
              <th>Fecha de devolución</th>
              <th>Cumplimiento</th>
            </tr>
          </thead>

          <tbody>
            {recentReturns.map((loan) => {
              const returnedAt = getTimestamp(
                getReturnDate(loan)
              );

              const dueAt = getTimestamp(
                loan.due_at
              );

              const verified =
                returnedAt !== null &&
                dueAt !== null;

              const late =
                verified && returnedAt > dueAt;

              return (
                <tr key={loan.id}>
                  <td>#{loan.id}</td>

                  <td>
                    <strong>
                      {loan.plan_code_snapshot ||
                        loan.plan?.code ||
                        "—"}
                    </strong>
                  </td>

                  <td>
                    {loan.engineer?.full_name || "—"}
                  </td>

                  <td>
                    {formatDate(getReturnDate(loan))}
                  </td>

                  <td>
                    <span
                      className={
                        late || !verified
                          ? "pa-catalog__status is-unavailable"
                          : "pa-catalog__status is-available"
                      }
                    >
                      {!verified
                        ? "Sin fecha verificable"
                        : late
                          ? "Fuera de plazo"
                          : "A tiempo"}
                    </span>
                  </td>
                </tr>
              );
            })}

            {recentReturns.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="pa-catalog__empty"
                >
                  No hay devoluciones registradas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// =====================================================
// QUICK ACTIONS COMPONENT
// =====================================================

function QuickActions({
  canManagePlans,
  onNavigate,
}) {
  const actions = [
    {
      id: "loans",
      label: "Gestionar préstamos",
    },
    {
      id: "returns",
      label: "Gestionar devoluciones",
    },
    {
      id: "engineers",
      label: "Gestionar ingenieros",
    },
    {
      id: "reports",
      label: "Consultar reportes",
    },
  ];

  if (canManagePlans) {
    actions.push({
      id: "catalog",
      label: "Administrar inventario",
    });
  }

  return (
    <section className="pa-panel">
      <div className="pa-catalog__heading">
        <div>
          <h2>Acciones rápidas</h2>

          <p>
            Accede directamente a las operaciones
            principales del sistema.
          </p>
        </div>
      </div>

      <div className="pa-category-grid">
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            className="pa-secondary-button"
            onClick={() => onNavigate(action.id)}
          >
            {action.label}
          </button>
        ))}
      </div>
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

  const [currentTime, setCurrentTime] = useState(
    () => Date.now()
  );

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

  const activePlans = plans.filter(
    (plan) => plan.is_active
  );

  const totalUnits = activePlans.reduce(
    (total, plan) =>
      total + getNumber(plan.total_units),
    0
  );

  const availableUnits = activePlans.reduce(
    (total, plan) =>
      total + getNumber(plan.available_units),
    0
  );

  const unavailableUnits = activePlans.reduce(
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
          ((availableUnits / totalUnits) * 100).toFixed(1)
        )
      : null;

  // ===================================================
  // OPERATIONAL STATISTICS
  // ===================================================

  const activeLoans = loans.filter(
    (loan) => !isReturned(loan)
  );

  const overdueLoans = loans.filter(
    (loan) => isOverdue(loan, currentTime)
  );

  const returnedLoans = loans.filter(isReturned);

  const activeEngineers = engineers.filter(
    (engineer) => engineer.is_active
  );

  const today = getDateKey(currentTime);

  const todayReturns = returnedLoans.filter(
    (loan) =>
      getDateKey(getReturnDate(loan)) === today
  );

  const todayLoans = loans.filter(
    (loan) => getDateKey(loan.loaned_at) === today
  );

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

      {/* Inventory statistics */}

      <div className="pa-catalog__heading">
        <div>
          <h2>Resumen del inventario</h2>

          <p>
            Indicadores de disponibilidad documental.
          </p>
        </div>
      </div>

      <section
        className="pa-stats-grid"
        aria-label="Indicadores de inventario"
      >
        <StatCard
          title="Planos registrados"
          value={activePlans.length}
          description="Referencias activas"
          icon="▤"
          variant="info"
        />

        <StatCard
          title="Unidades totales"
          value={totalUnits}
          description="Inventario documental activo"
          icon="▦"
          variant="neutral"
        />

        <StatCard
          title="Unidades disponibles"
          value={availableUnits}
          description="Disponibles para préstamo"
          icon="✓"
          variant={
            availableUnits > 0
              ? "success"
              : "warning"
          }
        />

        <StatCard
          title="Unidades no disponibles"
          value={unavailableUnits}
          description="Unidades de planos activos no disponibles"
          icon="⇄"
          variant={
            unavailableUnits > 0
              ? "warning"
              : "success"
          }
        />

        <StatCard
          title="Categorías"
          value={categories.length}
          description="Clasificaciones documentales"
          icon="▣"
          variant="info"
        />

        <StatCard
          title="Disponibilidad"
          value={availabilityPercentage}
          unit="%"
          description="Porcentaje del inventario activo"
          icon="%"
          variant={getAvailabilityVariant(
            availabilityPercentage
          )}
        />
      </section>

      {/* Private operational indicators */}

      {user && (
        <>
          <div className="pa-catalog__heading">
            <div>
              <h2>Resumen operativo</h2>

              <p>
                Seguimiento de préstamos, devoluciones
                e ingenieros.
              </p>
            </div>
          </div>

          <section
            className="pa-stats-grid"
            aria-label="Indicadores operativos"
          >
            <StatCard
              title="Ingenieros activos"
              value={activeEngineers.length}
              description="Ingenieros habilitados"
              icon="♙"
              variant="info"
            />

            <StatCard
              title="Préstamos pendientes"
              value={activeLoans.length}
              description="Pendientes de devolución"
              icon="⇄"
              variant={
                activeLoans.length > 0
                  ? "warning"
                  : "success"
              }
            />

            <StatCard
              title="Préstamos vencidos"
              value={overdueLoans.length}
              description={
                overdueLoans.length > 0
                  ? "Requieren atención inmediata"
                  : "No hay préstamos vencidos"
              }
              icon="!"
              variant={
                overdueLoans.length > 0
                  ? "danger"
                  : "success"
              }
            />

            <StatCard
              title="Devoluciones"
              value={returnedLoans.length}
              description="Total de préstamos devueltos"
              icon="↶"
              variant="operator"
            />

            <StatCard
              title="Préstamos de hoy"
              value={todayLoans.length}
              description="Entregas realizadas durante el día"
              icon="▦"
              variant="info"
            />

            <StatCard
              title="Devoluciones de hoy"
              value={todayReturns.length}
              description="Documentos recibidos durante el día"
              icon="✓"
              variant="success"
            />

            <StatCard
              title="Préstamos históricos"
              value={loans.length}
              description="Total de movimientos registrados"
              icon="▥"
              variant="neutral"
            />

            <StatCard
              title="Ingenieros registrados"
              value={engineers.length}
              description="Total de registros de ingenieros"
              icon="♙"
              variant="info"
            />
          </section>
        </>
      )}

      {/* Operational alerts */}

      {canOperate && overdueLoans.length > 0 && (
        <section
          className="pa-panel pa-operator-alert"
          style={{
            borderLeft: "4px solid #b91c1c",
            background: "#fef2f2",
          }}
        >
          <h2
            style={{
              color: "#b91c1c",
            }}
          >
            Préstamos que requieren atención
          </h2>

          <p>
            Hay {overdueLoans.length} préstamos vencidos
            pendientes de devolución.
          </p>

          <button
            type="button"
            className="pa-primary-button"
            onClick={() => onNavigate("returns")}
          >
            Revisar devoluciones pendientes
          </button>
        </section>
      )}

      {/* Quick actions */}

      {canOperate && (
        <QuickActions
          canManagePlans={canManagePlans}
          onNavigate={onNavigate}
        />
      )}

      {/* Recent operational activity */}

      {user && (
        <>
          <RecentLoans
            loans={loans}
            currentTime={currentTime}
            onNavigate={() => onNavigate("loans")}
          />

          <RecentReturns
            loans={loans}
            onNavigate={() => onNavigate("returns")}
          />
        </>
      )}

      {/* Reports shortcut */}

      <section className="pa-panel">
        <div className="pa-catalog__heading">
          <div>
            <h2>Reportes y estadísticas</h2>

            <p>
              Consulta los indicadores de inventario,
              los planos más solicitados y los reportes
              disponibles para tu perfil.
            </p>
          </div>

          <button
            type="button"
            className="pa-primary-button"
            onClick={() => onNavigate("reports")}
          >
            Ver reportes →
          </button>
        </div>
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

      <div className="pa-category-grid">
        {categories.map((category) => {
          const categoryPlans = plans.filter(
            (plan) =>
              plan.is_active &&
              String(plan.category_id) ===
                String(category.id)
          );

          const totalUnits = categoryPlans.reduce(
            (total, plan) =>
              total + getNumber(plan.total_units),
            0
          );

          const availableUnits = categoryPlans.reduce(
            (total, plan) =>
              total + getNumber(plan.available_units),
            0
          );

          return (
            <div
              className="pa-category-tile"
              key={category.id}
            >
              <span aria-hidden="true">
                ▣
              </span>

              <div>
                <strong>
                  {category.name}
                </strong>

                <p>
                  {categoryPlans.length} planos activos
                </p>

                <small>
                  {availableUnits} de {totalUnits} unidades
                  disponibles
                </small>
              </div>
            </div>
          );
        })}
      </div>

      {categories.length === 0 && (
        <p>No hay categorías registradas.</p>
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
  const [form, setForm] = useState({
    ...EMPTY_PLAN,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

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
        description: form.description.trim(),
        category_id: Number(form.category_id),
        total_units: Number(form.total_units),
      };

      // Required field validation

      if (!payload.code || !payload.title) {
        throw new Error(
          "El código y el nombre son obligatorios."
        );
      }

      // Field length validation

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

      // Category validation

      if (
        !Number.isInteger(payload.category_id) ||
        payload.category_id <= 0 ||
        !categories.some(
          (category) =>
            Number(category.id) === payload.category_id
        )
      ) {
        throw new Error(
          "Selecciona una categoría válida."
        );
      }

      // Inventory validation

      if (
        form.total_units === "" ||
        !Number.isInteger(payload.total_units) ||
        payload.total_units < 0
      ) {
        throw new Error(
          "Ingresa una cantidad de unidades válida."
        );
      }

      // Register the plan through the API

      const result = await apiRequest("/plans", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!result?.data?.id) {
        throw new Error(
          "El servidor no confirmó el registro del plano."
        );
      }

      await onCreated(result.data);
    } catch (err) {
      setError(
        err.message ||
          "No fue posible registrar el plano."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="pa-panel pa-create-panel">
      <div className="pa-form-heading">
        <h2>Registrar nuevo plano</h2>

        <p>
          Completa la información del nuevo documento.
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
              saving || categories.length === 0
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
  disabled,
  onNavigate,
}) {
  return (
    <aside className="pa-sidebar">
      <div className="pa-brand">
        <div className="pa-brand-icon">
          ▤
        </div>

        <div>
          <strong>Plans Archive</strong>

          <small>Gestión documental</small>
        </div>
      </div>

      <p className="pa-sidebar-label">
        MENÚ PRINCIPAL
      </p>

      <nav
        className="pa-sidebar-nav"
        aria-label="Menú principal"
      >
        {menu.map((item) => (
          <button
            key={item.id}
            type="button"
            className={
              currentPage.id === item.id
                ? "is-active"
                : ""
            }
            aria-current={
              currentPage.id === item.id
                ? "page"
                : undefined
            }
            onClick={() => onNavigate(item.id)}
            disabled={disabled}
          >
            <span aria-hidden="true">
              {item.icon}
            </span>

            {item.name}
          </button>
        ))}
      </nav>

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
// TOPBAR COMPONENT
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
    <header className="pa-topbar">
      <div>
        <span className="pa-eyebrow">
          SISTEMA DE INVENTARIO DOCUMENTAL
        </span>

        <h1>{currentPage.name}</h1>

        <p>
          Gestión y control de planos de ingeniería.
        </p>
      </div>

      <div className="pa-account">
        {user ? (
          <>
            <div>
              <strong>
                {user.name || user.email}
              </strong>

              <p>{roleName}</p>
            </div>

            <button
              type="button"
              className="pa-secondary-button"
              onClick={onLogout}
              disabled={loggingOut}
            >
              {loggingOut
                ? "Cerrando sesión..."
                : "Cerrar sesión"}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="pa-primary-button"
            onClick={onLogin}
          >
            Iniciar sesión
          </button>
        )}
      </div>
    </header>
  );
}

// =====================================================
// MAIN APPLICATION
// =====================================================

export default function App() {
  // ===================================================
  // AUTHENTICATION STATE
  // ===================================================

  const [user, setUser] = useState(null);

  const [restoringSession, setRestoringSession] =
    useState(() => Boolean(getToken()));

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

  const authenticated = Boolean(user);

  const isAdmin =
    user?.role === "admin";

  const isOperator =
    user?.role === "operator";

  const canManagePlans = isAdmin;

  const canOperate =
    isAdmin || isOperator;

  const roleName = user
    ? ROLE_NAMES[user.role] || "Usuario"
    : "Visitante";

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
          setUser(authenticatedUser);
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
          setRestoringSession(false);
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

    const controller = new AbortController();

    const currentToken = getToken();

    loadApplicationData(
      authenticated,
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

        if (err.status === 401) {
          clearToken();

          setUser(null);
          setData(EMPTY_DATA);
          setDataReady(false);
          setPage("dashboard");
          setShowPlanForm(false);
          setSuccessMessage("");
          setShowLogin(true);
        }

        setError(
          err.message ||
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
    restoringSession,
    revision,
  ]);

  // ===================================================
  // REFRESH APPLICATION DATA
  // ===================================================

  async function refreshData() {
    const currentToken = getToken();

    setError("");

    try {
      const result = await loadApplicationData(
        authenticated
      );

      if (currentToken !== getToken()) {
        throw new Error(
          "La sesión cambió durante la actualización."
        );
      }

      setData(result);
      setDataReady(true);

      return result;
    } catch (err) {
      if (currentToken === getToken()) {
        setError(
          err.message ||
            "No fue posible actualizar la información."
        );

        if (err.status === 401) {
          clearToken();

          setUser(null);
          setData(EMPTY_DATA);
          setDataReady(false);
          setPage("dashboard");
          setShowPlanForm(false);
          setSuccessMessage("");
          setShowLogin(true);
        }
      }

      throw err;
    }
  }

  function retryLoad() {
    setLoading(true);
    setError("");

    setRevision(
      (current) => current + 1
    );
  }

  // ===================================================
  // NAVIGATION
  // ===================================================

  function navigate(nextPage) {
    const destination = MENU_ITEMS.find(
      (item) => item.id === nextPage
    );

    if (!destination || loggingOut) {
      return;
    }

    if (destination.private && !user) {
      setShowLogin(true);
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
  // LOGIN
  // ===================================================

  function handleLogin(authenticatedUser) {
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
  // LOGOUT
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
  // PLAN REGISTRATION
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
  // DERIVED INTERFACE DATA
  // ===================================================

  const visibleMenu = MENU_ITEMS.filter(
    (item) => !item.private || authenticated
  ).map((item) => {
    if (item.id !== "dashboard") {
      return item;
    }

    return {
      ...item,

      name: isAdmin
        ? "Panel administrativo"
        : isOperator
          ? "Panel operativo"
          : "Panel principal",
    };
  });

  const currentPage =
    visibleMenu.find(
      (item) => item.id === page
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
          onClick={() => setShowLogin(false)}
        >
          ← Volver al panel
        </button>

        <Login onLogin={handleLogin} />
      </div>
    );
  }

  // ===================================================
  // APPLICATION INTERFACE
  // ===================================================

  return (
    <div className="pa-app">
      {/* Sidebar */}

      <Sidebar
        menu={visibleMenu}
        currentPage={currentPage}
        roleName={roleName}
        disabled={loggingOut}
        onNavigate={navigate}
      />

      {/* Main content */}

      <main className="pa-main">
        {/* Top navigation */}

        <Topbar
          currentPage={currentPage}
          user={user}
          roleName={roleName}
          loggingOut={loggingOut}
          onLogin={() => setShowLogin(true)}
          onLogout={handleLogout}
        />

        {/* Page content */}

        <div className="pa-main-content">
          {/* System messages */}

          {error && (
            <ErrorMessage
              message={error}
              onRetry={retryLoad}
            />
          )}

          {successMessage && (
            <div
              className="pa-success-message"
              role="status"
            >
              ✓ {successMessage}
            </div>
          )}

          {/* Application loading state */}

          {loading || loggingOut ? (
            <LoadingState />
          ) : !dataReady ? (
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
                onClick={retryLoad}
              >
                Intentar nuevamente
              </button>
            </section>
          ) : (
            <>
              {/* Role-based dashboard */}

              {currentPage.id === "dashboard" && (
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
                    canManagePlans={canManagePlans}
                    onNavigate={navigate}
                  />
                )
              )}

              {/* Plan catalog */}

              {currentPage.id === "catalog" && (
                <>
                  <div className="pa-catalog-actions">
                    <div>
                      <h2>Inventario de planos</h2>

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

                  {showPlanForm && canManagePlans && (
                    <PlanForm
                      categories={data.categories}
                      onCancel={() =>
                        setShowPlanForm(false)
                      }
                      onCreated={handlePlanCreated}
                    />
                  )}

                  <PlanCatalog
                    plans={data.plans}
                    categories={data.categories}
                    canManagePlans={canManagePlans}
                    onRefresh={refreshData}
                  />
                </>
              )}

              {/* Categories */}

              {currentPage.id === "categories" && (
                <Categories
                  categories={data.categories}
                  plans={data.plans}
                />
              )}

              {/* Engineers */}

              {currentPage.id === "engineers" &&
                authenticated && (
                  <Engineers
                    engineers={data.engineers}
                    canOperate={canOperate}
                    onRefresh={refreshData}
                  />
                )}

              {/* Loans */}

              {currentPage.id === "loans" &&
                authenticated && (
                  <Loans
                    plans={data.plans}
                    engineers={data.engineers}
                    loans={data.loans}
                    canOperate={canOperate}
                    onRefresh={refreshData}
                  />
                )}

              {/* Returns */}

              {currentPage.id === "returns" &&
                authenticated && (
                  <Returns
                    loans={data.loans}
                    engineers={data.engineers}
                    canOperate={canOperate}
                    onRefresh={refreshData}
                  />
                )}

              {/* Reports and analytics */}

              {currentPage.id === "reports" && (
                <Reports
                  report={data.report}
                  plans={data.plans}
                  categories={data.categories}
                  engineers={
                    authenticated
                      ? data.engineers
                      : []
                  }
                  loans={
                    authenticated
                      ? data.loans
                      : []
                  }
                  authenticated={authenticated}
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