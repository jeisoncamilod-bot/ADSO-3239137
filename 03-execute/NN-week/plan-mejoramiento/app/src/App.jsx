import { useEffect, useState } from "react";

import Login from "./components/Login";
import PlanCatalog from "./components/plans/PlanCatalog";
import Engineers from "./components/engineers/Engineers";
import Loans from "./components/loans/Loans";
import Returns from "./components/returns/Returns";
import Reports from "./components/reports/Reports";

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

function isOverdue(loan, currentTime) {
  if (isReturned(loan) || !loan.due_at) {
    return false;
  }

  const dueDate = new Date(loan.due_at).getTime();

  return (
    Number.isFinite(dueDate) &&
    dueDate < currentTime
  );
}

function formatDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeZone: "America/Bogota",
  }).format(date);
}

function getLoanStatus(loan, currentTime) {
  if (isReturned(loan)) {
    return "Devuelto";
  }

  if (isOverdue(loan, currentTime)) {
    return "Vencido";
  }

  return "Activo";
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
    plans,

    categories: Array.isArray(categoriesResult?.data)
      ? categoriesResult.data
      : [],

    engineers,

    loans,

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
            Últimos movimientos registrados
            en el sistema.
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

            {recentLoans.map((loan) => (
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
                  {formatDate(loan.due_at)}
                </td>

                <td>
                  <span
                    className={
                      isOverdue(loan, currentTime)
                        ? "pa-catalog__status is-unavailable"
                        : "pa-catalog__status is-available"
                    }
                  >
                    {getLoanStatus(
                      loan,
                      currentTime
                    )}
                  </span>
                </td>

              </tr>
            ))}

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
// DASHBOARD COMPONENT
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
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  // Inventory statistics

  const availableUnits = plans.reduce(
    (total, plan) =>
      total + Number(plan.available_units || 0),
    0
  );

  const unavailableUnits = plans.reduce(
    (total, plan) =>
      total +
      Math.max(
        0,
        Number(plan.total_units || 0) -
          Number(plan.available_units || 0)
      ),
    0
  );

  // Loan statistics

  const activeLoans = loans.filter(
    (loan) => !isReturned(loan)
  );

  const overdueLoans = loans.filter(
    (loan) => isOverdue(loan, currentTime)
  );

  const returnedLoans = loans.filter(
    isReturned
  );

  const activeEngineers = engineers.filter(
    (engineer) => engineer.is_active
  );

  const isOperator =
    user?.role === "operator";

  return (
    <>

      {/* Welcome section */}

      <section className="pa-welcome">

        <div>

          <span>
            {isOperator
              ? "GESTIÓN OPERATIVA"
              : "BIENVENIDO A PLANS ARCHIVE"}
          </span>

          <h2>
            {isOperator
              ? "Panel del planotecario"
              : canManagePlans
                ? "Panel de administración"
                : "Control de planos en un solo lugar"}
          </h2>

          <p>
            {isOperator
              ? "Administra los préstamos, las devoluciones y los registros de ingenieros."
              : "Gestiona y consulta el inventario documental de ingeniería desde una plataforma centralizada."}
          </p>

        </div>

        <button
          type="button"
          onClick={() =>
            onNavigate(
              canOperate ? "loans" : "catalog"
            )
          }
        >
          {canOperate
            ? "Gestionar préstamos →"
            : "Explorar planos →"}
        </button>

      </section>

      {/* Inventory statistics */}

      <section className="pa-stats-grid">

        <StatCard
          title="Planos registrados"
          value={plans.length}
          description="Planos activos en el inventario"
          icon="▤"
        />

        <StatCard
          title="Unidades disponibles"
          value={availableUnits}
          description="Disponibles para préstamo"
          icon="✓"
        />

        <StatCard
          title="Categorías"
          value={categories.length}
          description="Clasificaciones documentales"
          icon="▣"
        />

        <StatCard
          title="Unidades no disponibles"
          value={unavailableUnits}
          description="Unidades no disponibles de planos activos"
          icon="⇄"
        />

        {user && (
          <>

            <StatCard
              title="Ingenieros activos"
              value={activeEngineers.length}
              description="Ingenieros habilitados"
              icon="♙"
            />

            <StatCard
              title="Préstamos activos"
              value={activeLoans.length}
              description="Pendientes de devolución"
              icon="⇄"
            />

            <StatCard
              title="Préstamos vencidos"
              value={overdueLoans.length}
              description="Requieren seguimiento"
              icon="!"
            />

            <StatCard
              title="Devoluciones"
              value={returnedLoans.length}
              description="Total de préstamos devueltos"
              icon="✓"
            />

          </>
        )}

      </section>

      {/* Quick actions */}

      {canOperate && (
        <section className="pa-panel">

          <h2>Acciones rápidas</h2>

          <p>
            Accede directamente a las operaciones
            principales del sistema.
          </p>

          <div className="pa-category-grid">

            <button
              type="button"
              className="pa-secondary-button"
              onClick={() => onNavigate("loans")}
            >
              Registrar préstamo
            </button>

            <button
              type="button"
              className="pa-secondary-button"
              onClick={() => onNavigate("returns")}
            >
              Gestionar devolución
            </button>

            <button
              type="button"
              className="pa-secondary-button"
              onClick={() => onNavigate("engineers")}
            >
              Gestionar ingenieros
            </button>

            <button
              type="button"
              className="pa-secondary-button"
              onClick={() => onNavigate("reports")}
            >
              Consultar reportes
            </button>

            {canManagePlans && (
              <button
                type="button"
                className="pa-secondary-button"
                onClick={() => onNavigate("catalog")}
              >
                Administrar inventario
              </button>
            )}

          </div>

        </section>
      )}

      {/* Recent activity */}

      {user && (
        <RecentLoans
          loans={loans}
          currentTime={currentTime}
          onNavigate={() => onNavigate("loans")}
        />
      )}

      {/* Read-only catalog */}

      <PlanCatalog
        plans={plans}
        categories={categories}
      />

    </>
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
            Number(category.id) ===
            payload.category_id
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

      // Register plan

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
// MAIN APPLICATION
// =====================================================

export default function App() {

  // Authentication state

  const [user, setUser] = useState(null);

  const [restoringSession, setRestoringSession] =
    useState(() => Boolean(getToken()));

  const [showLogin, setShowLogin] =
    useState(false);

  const [loggingOut, setLoggingOut] =
    useState(false);

  // Navigation state

  const [page, setPage] =
    useState("dashboard");

  // Application data

  const [data, setData] =
    useState(EMPTY_DATA);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [revision, setRevision] =
    useState(0);

  // Interface state

  const [showPlanForm, setShowPlanForm] =
    useState(false);

  const [successMessage, setSuccessMessage] =
    useState("");

  // ===================================================
  // ROLE PERMISSIONS
  // ===================================================

  const authenticated = Boolean(user);

  const canManagePlans =
    user?.role === "admin";

  const canOperate =
    user?.role === "admin" ||
    user?.role === "operator";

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

    loadApplicationData(
      authenticated,
      controller.signal
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setError("");
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) {
          return;
        }

        if (err.status === 401) {
          clearToken();

          setUser(null);
          setData(EMPTY_DATA);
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
        if (!controller.signal.aborted) {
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

      if (currentToken === getToken()) {
        setData(result);
      }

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
  }

  // ===================================================
  // LOGIN
  // ===================================================

  function handleLogin(authenticatedUser) {
    setUser(authenticatedUser);
    setShowLogin(false);
    setPage("dashboard");
    setLoading(true);
    setError("");
    setSuccessMessage("");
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
      // The creation succeeded.
      // The refresh error is displayed separately.
    }
  }

  // ===================================================
  // DERIVED INTERFACE DATA
  // ===================================================

  const visibleMenu = MENU_ITEMS.filter(
    (item) =>
      !item.private || authenticated
  );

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

      <aside className="pa-sidebar">

        <div className="pa-brand">

          <div className="pa-brand-icon">
            ▤
          </div>

          <div>
            <strong>Plans Archive</strong>

            <small>
              Gestión documental
            </small>
          </div>

        </div>

        <p className="pa-sidebar-label">
          MENÚ PRINCIPAL
        </p>

        <nav
          className="pa-sidebar-nav"
          aria-label="Menú principal"
        >

          {visibleMenu.map((item) => (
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
              onClick={() => navigate(item.id)}
              disabled={loggingOut}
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

      {/* Main content */}

      <main className="pa-main">

        {/* Top navigation */}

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
                  onClick={handleLogout}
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
                onClick={() => setShowLogin(true)}
              >
                Iniciar sesión
              </button>
            )}

          </div>

        </header>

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

          {loading || loggingOut ? (
            <LoadingState />
          ) : (
            <>

              {/* Dashboard */}

              {currentPage.id === "dashboard" && (
                <Dashboard
                  user={user}
                  data={data}
                  canOperate={canOperate}
                  canManagePlans={canManagePlans}
                  onNavigate={navigate}
                />
              )}

              {/* Plan catalog */}

              {currentPage.id === "catalog" && (
                <>

                  <div className="pa-catalog-actions">

                    <div>

                      <h2>
                        Inventario de planos
                      </h2>

                      <p>
                        Consulta y administra la información
                        y disponibilidad de los documentos.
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
                <section className="pa-panel">

                  <h2>
                    Categorías registradas
                  </h2>

                  <p>
                    Clasificación de los documentos
                    de ingeniería.
                  </p>

                  <div className="pa-category-grid">

                    {data.categories.map((category) => {
                      const categoryPlans =
                        data.plans.filter(
                          (plan) =>
                            Number(plan.category_id) ===
                            Number(category.id)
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
                              {categoryPlans.length}
                              {" "}planos activos
                            </p>

                          </div>

                        </div>
                      );
                    })}

                  </div>

                  {data.categories.length === 0 && (
                    <p>
                      No hay categorías registradas.
                    </p>
                  )}

                </section>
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

              {/* Reports */}

              {currentPage.id === "reports" && (
                <Reports
                  report={data.report}
                />
              )}

            </>
          )}

        </div>

      </main>

    </div>
  );
}