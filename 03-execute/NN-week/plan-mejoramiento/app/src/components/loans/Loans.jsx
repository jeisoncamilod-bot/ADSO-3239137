import { useEffect, useState } from "react";
import { apiRequest } from "../../services/auth";

// =====================================================
// MODULE CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;
const MAX_ACTIVE_LOANS = 3;

const EMPTY_FORM = {
  plan_id: "",
  engineer_id: "",
};

// =====================================================
// BUSINESS HELPERS
// =====================================================

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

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

function getLoanStatus(loan, currentTime) {
  if (isReturned(loan)) {
    return {
      value: "returned",
      label: "Devuelto",
      className: "is-available",
    };
  }

  if (isOverdue(loan, currentTime)) {
    return {
      value: "overdue",
      label: "Vencido",
      className: "is-unavailable",
    };
  }

  return {
    value: "active",
    label: "Activo",
    className: "is-available",
  };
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
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(date);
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

function getEngineerName(loan, engineers) {
  if (loan.engineer?.full_name) {
    return loan.engineer.full_name;
  }

  const engineer = engineers.find(
    (item) =>
      String(item.id) === String(loan.engineer_id)
  );

  return engineer?.full_name || "No identificado";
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

function getEngineerLoans(loans, engineerId) {
  return loans.filter(
    (loan) =>
      String(loan.engineer_id) === String(engineerId) &&
      !isReturned(loan)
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
  // Registration state

  const [form, setForm] = useState({
    ...EMPTY_FORM,
  });

  const [showForm, setShowForm] = useState(false);

  const [planSearch, setPlanSearch] = useState("");
  const [engineerSearch, setEngineerSearch] =
    useState("");

  // Filter state

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  // Operation state

  const [busy, setBusy] = useState(false);
  const [returningId, setReturningId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Current time for overdue calculations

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

  const canManage =
    canOperate && typeof onRefresh === "function";

  const operationInProgress =
    busy || returningId !== null;

  // ===================================================
  // LOAN STATISTICS
  // ===================================================

  const totalLoans = loans.length;

  const activeLoans = loans.filter(
    (loan) => !isReturned(loan)
  );

  const overdueLoans = activeLoans.filter(
    (loan) => isOverdue(loan, currentTime)
  );

  const returnedLoans = loans.filter(isReturned);

  const currentLoans =
    activeLoans.length - overdueLoans.length;

  // ===================================================
  // AVAILABLE PLANS
  // ===================================================

  const availablePlans = plans.filter(
    (plan) =>
      plan.is_active &&
      Number(plan.available_units) > 0
  );

  const normalizedPlanSearch =
    normalizeText(planSearch);

  const filteredPlans = availablePlans.filter(
    (plan) => {
      const text = normalizeText(
        [
          plan.code,
          plan.title,
          plan.description,
          plan.category?.name,
        ]
          .filter(Boolean)
          .join(" ")
      );

      return (
        String(plan.id) === form.plan_id ||
        text.includes(normalizedPlanSearch)
      );
    }
  );

  // ===================================================
  // AVAILABLE ENGINEERS
  // ===================================================

  const activeEngineers = engineers.filter(
    (engineer) => engineer.is_active
  );

  const normalizedEngineerSearch =
    normalizeText(engineerSearch);

  const filteredEngineers = activeEngineers.filter(
    (engineer) => {
      const text = normalizeText(
        [
          engineer.employee_code,
          engineer.full_name,
          engineer.email,
        ]
          .filter(Boolean)
          .join(" ")
      );

      return (
        String(engineer.id) === form.engineer_id ||
        text.includes(normalizedEngineerSearch)
      );
    }
  );

  // ===================================================
  // SELECTED RECORDS
  // ===================================================

  const selectedPlan = availablePlans.find(
    (plan) =>
      String(plan.id) === form.plan_id
  );

  const selectedEngineer = activeEngineers.find(
    (engineer) =>
      String(engineer.id) === form.engineer_id
  );

  const selectedEngineerLoans = selectedEngineer
    ? getEngineerLoans(loans, selectedEngineer.id)
    : [];

  const selectedEngineerOverdueLoans =
    selectedEngineerLoans.filter(
      (loan) => isOverdue(loan, currentTime)
    );

  const remainingLoanCapacity = Math.max(
    0,
    MAX_ACTIVE_LOANS -
      selectedEngineerLoans.length
  );

  const hasReachedLimit =
    selectedEngineerLoans.length >= MAX_ACTIVE_LOANS;

  const hasOverdueLoans =
    selectedEngineerOverdueLoans.length > 0;

  const canCreateLoan =
    canManage &&
    Boolean(selectedPlan) &&
    Boolean(selectedEngineer) &&
    !hasReachedLimit &&
    !hasOverdueLoans &&
    !operationInProgress;

  // ===================================================
  // LOAN HISTORY FILTERS
  // ===================================================

  const normalizedSearch = normalizeText(search);

  const filteredLoans = loans
    .filter((loan) => {
      const text = normalizeText(
        [
          loan.id,
          getPlanCode(loan),
          getPlanTitle(loan),
          getEngineerName(loan, engineers),
          loan.category_name_snapshot,
        ]
          .filter(Boolean)
          .join(" ")
      );

      const matchesSearch =
        text.includes(normalizedSearch);

      const loanStatus = getLoanStatus(
        loan,
        currentTime
      );

      const matchesStatus =
        status === "all" ||
        (
          status === "pending" &&
          !isReturned(loan)
        ) ||
        loanStatus.value === status;

      return matchesSearch && matchesStatus;
    })
    .sort(
      (first, second) =>
        Number(second.id) - Number(first.id)
    );

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLoans.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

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

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function resetForm() {
    setForm({ ...EMPTY_FORM });
    setPlanSearch("");
    setEngineerSearch("");
  }

  function openForm() {
    if (!canManage || operationInProgress) {
      return;
    }

    resetForm();
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    if (operationInProgress) {
      return;
    }

    resetForm();
    setError("");
    setShowForm(false);
  }

  // ===================================================
  // FILTER MANAGEMENT
  // ===================================================

  function handleSearch(event) {
    setSearch(event.target.value);
    setPage(1);
  }

  function handleStatus(event) {
    setStatus(event.target.value);
    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setStatus("all");
    setPage(1);
  }

  // ===================================================
  // CREATE LOAN
  // ===================================================

  async function createLoan(event) {
    event.preventDefault();

    if (!canManage || operationInProgress) {
      return;
    }

    setError("");
    setSuccess("");

    const requestTime = Date.now();

    // Validate selected plan

    if (
      !selectedPlan ||
      Number(selectedPlan.available_units) <= 0
    ) {
      setError(
        "Selecciona un plano activo con unidades disponibles."
      );

      return;
    }

    // Validate selected engineer

    if (!selectedEngineer) {
      setError(
        "Selecciona un ingeniero activo."
      );

      return;
    }

    // Validate maximum active loans

    if (
      selectedEngineerLoans.length >=
      MAX_ACTIVE_LOANS
    ) {
      setError(
        "El ingeniero alcanzó el máximo de tres préstamos activos."
      );

      return;
    }

    // Validate overdue loans

    if (
      selectedEngineerLoans.some(
        (loan) => isOverdue(loan, requestTime)
      )
    ) {
      setError(
        "El ingeniero tiene préstamos vencidos. Debe realizar las devoluciones pendientes."
      );

      return;
    }

    setBusy(true);

    try {
      const payload = {
        plan_id: Number(selectedPlan.id),
        engineer_id: Number(selectedEngineer.id),
      };

      const result = await apiRequest("/loans", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const createdLoan = result?.data;

      const dueDate = createdLoan?.due_at
        ? ` Fecha límite: ${formatDate(
            createdLoan.due_at
          )}.`
        : "";

      setSuccess(
        `Préstamo registrado correctamente.${dueDate}`
      );

      resetForm();
      setShowForm(false);
      clearFilters();

      // Refresh inventory and loan history

      try {
        await onRefresh();
      } catch {
        setError(
          "El préstamo fue registrado, pero no se pudo actualizar el inventario. Recarga la información antes de registrar otro préstamo."
        );
      }
    } catch (err) {
      setError(
        err.message ||
          "No fue posible registrar el préstamo."
      );
    } finally {
      setBusy(false);
    }
  }

  // ===================================================
  // REGISTER RETURN
  // ===================================================

  async function returnLoan(loan) {
    if (
      !canManage ||
      operationInProgress ||
      isReturned(loan)
    ) {
      return;
    }

    const confirmed = window.confirm(
      `¿Confirmas la devolución del plano ${getPlanCode(
        loan
      )} correspondiente al préstamo #${loan.id}?`
    );

    if (!confirmed) {
      return;
    }

    setReturningId(loan.id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/loans/${loan.id}/returns`,
        {
          method: "POST",
          body: JSON.stringify({}),
        }
      );

      setSuccess(
        `Devolución del préstamo #${loan.id} registrada correctamente.`
      );

      try {
        await onRefresh();
      } catch {
        setError(
          "La devolución fue registrada, pero no se pudo actualizar el inventario. Recarga la información."
        );
      }
    } catch (err) {
      setError(
        err.message ||
          "No fue posible registrar la devolución."
      );
    } finally {
      setReturningId(null);
    }
  }

  // ===================================================
  // LOANS INTERFACE
  // ===================================================

  return (
    <section className="pa-catalog">

      {/* Module heading */}

      <div className="pa-catalog__heading">
        <div>
          <h2>Gestión de préstamos</h2>

          <p>
            Controla la circulación de planos,
            los vencimientos y las devoluciones.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            className="pa-primary-button"
            onClick={
              showForm ? closeForm : openForm
            }
            disabled={operationInProgress}
          >
            {showForm
              ? "Cerrar formulario"
              : "+ Nuevo préstamo"}
          </button>
        )}
      </div>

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

      {/* Loan statistics */}

      <div className="pa-category-grid">

        <div className="pa-category-tile">
          <span aria-hidden="true">▤</span>

          <div>
            <small>Total de préstamos</small>
            <h2>{totalLoans}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <span aria-hidden="true">⇄</span>

          <div>
            <small>Activos sin vencer</small>
            <h2>{currentLoans}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <span aria-hidden="true">!</span>

          <div>
            <small>Préstamos vencidos</small>
            <h2>{overdueLoans.length}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <span aria-hidden="true">✓</span>

          <div>
            <small>Préstamos devueltos</small>
            <h2>{returnedLoans.length}</h2>
          </div>
        </div>

      </div>

      {/* Loan registration form */}

      {showForm && canManage && (
        <section className="pa-panel pa-create-panel">

          <div className="pa-form-heading">
            <h2>Registrar nuevo préstamo</h2>

            <p>
              Selecciona un plano disponible
              y un ingeniero autorizado.
            </p>
          </div>

          <form
            className="pa-create-form"
            onSubmit={createLoan}
          >

            {/* Plan search */}

            <label>
              Buscar plano

              <input
                type="search"
                placeholder="Código o nombre del plano..."
                value={planSearch}
                onChange={(event) =>
                  setPlanSearch(event.target.value)
                }
                disabled={operationInProgress}
              />
            </label>

            {/* Engineer search */}

            <label>
              Buscar ingeniero

              <input
                type="search"
                placeholder="Código, nombre o correo..."
                value={engineerSearch}
                onChange={(event) =>
                  setEngineerSearch(
                    event.target.value
                  )
                }
                disabled={operationInProgress}
              />
            </label>

            {/* Plan selection */}

            <label>
              Plano disponible

              <select
                name="plan_id"
                required
                value={form.plan_id}
                onChange={handleChange}
                disabled={operationInProgress}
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

              <small>
                {filteredPlans.length}
                {" "}planos disponibles para seleccionar.
              </small>
            </label>

            {/* Engineer selection */}

            <label>
              Ingeniero responsable

              <select
                name="engineer_id"
                required
                value={form.engineer_id}
                onChange={handleChange}
                disabled={operationInProgress}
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

              <small>
                {filteredEngineers.length}
                {" "}ingenieros activos encontrados.
              </small>
            </label>

            {/* Selected plan information */}

            {selectedPlan && (
              <div className="pa-panel">

                <h3>Información del plano</h3>

                <p>
                  <strong>Código:</strong>
                  {" "}{selectedPlan.code}
                </p>

                <p>
                  <strong>Nombre:</strong>
                  {" "}{selectedPlan.title}
                </p>

                <p>
                  <strong>Unidades totales:</strong>
                  {" "}{selectedPlan.total_units}
                </p>

                <p>
                  <strong>Unidades disponibles:</strong>
                  {" "}{selectedPlan.available_units}
                </p>

              </div>
            )}

            {/* Selected engineer information */}

            {selectedEngineer && (
              <div className="pa-panel">

                <h3>Información del ingeniero</h3>

                <p>
                  <strong>Nombre:</strong>
                  {" "}{selectedEngineer.full_name}
                </p>

                <p>
                  <strong>Préstamos pendientes:</strong>
                  {" "}{selectedEngineerLoans.length}
                  {" / "}{MAX_ACTIVE_LOANS}
                </p>

                <p>
                  <strong>Préstamos vencidos:</strong>
                  {" "}{selectedEngineerOverdueLoans.length}
                </p>

                <p>
                  <strong>Cupo restante:</strong>
                  {" "}{remainingLoanCapacity}
                </p>

              </div>
            )}

            {/* Business rule warnings */}

            {hasReachedLimit && (
              <p
                className="pa-create-error pa-create-full"
                role="alert"
              >
                El ingeniero alcanzó el límite máximo
                de préstamos activos.
              </p>
            )}

            {hasOverdueLoans && (
              <p
                className="pa-create-error pa-create-full"
                role="alert"
              >
                El ingeniero tiene préstamos vencidos
                y no puede registrar nuevos préstamos.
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

            {/* Form actions */}

            <div className="pa-form-actions pa-create-full">

              <button
                type="button"
                className="pa-secondary-button"
                onClick={closeForm}
                disabled={operationInProgress}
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
      )}

      {/* History heading */}

      <div className="pa-catalog__heading">
        <div>
          <h2>Historial de préstamos</h2>

          <p>
            Consulta los movimientos y el estado
            de cada préstamo registrado.
          </p>
        </div>

        <span>
          {filteredLoans.length} resultados
        </span>
      </div>

      {/* History filters */}

      <div className="pa-catalog__filters">

        <input
          type="search"
          placeholder="Buscar préstamo, plano o ingeniero..."
          aria-label="Buscar préstamos"
          value={search}
          onChange={handleSearch}
        />

        <select
          value={status}
          onChange={handleStatus}
          aria-label="Filtrar préstamos por estado"
        >
          <option value="all">
            Todos los estados
          </option>

          <option value="pending">
            Pendientes de devolución
          </option>

          <option value="active">
            Activos sin vencer
          </option>

          <option value="overdue">
            Vencidos
          </option>

          <option value="returned">
            Devueltos
          </option>
        </select>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={clearFilters}
        >
          Limpiar filtros
        </button>

      </div>

      {/* Loan history table */}

      <div className="pa-catalog__table-wrap">

        <table className="pa-catalog__table">

          <thead>
            <tr>
              <th>ID</th>
              <th>Plano</th>
              <th>Ingeniero</th>
              <th>Fecha de préstamo</th>
              <th>Fecha límite</th>
              <th>Fecha de devolución</th>
              <th>Estado</th>

              {canManage && (
                <th>Acciones</th>
              )}
            </tr>
          </thead>

          <tbody>

            {visibleLoans.map((loan) => {
              const loanStatus = getLoanStatus(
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
                      {getPlanCode(loan)}
                    </strong>

                    <div>
                      <small>
                        {getPlanTitle(loan)}
                      </small>
                    </div>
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
                    {formatDate(loan.due_at)}
                  </td>

                  <td>
                    {formatDate(
                      getReturnDate(loan)
                    )}
                  </td>

                  <td>
                    <span
                      className={
                        `pa-catalog__status ${loanStatus.className}`
                      }
                    >
                      {loanStatus.label}
                    </span>
                  </td>

                  {canManage && (
                    <td>

                      {isReturned(loan) ? (
                        <span>
                          Completado
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="pa-secondary-button"
                          disabled={
                            operationInProgress ||
                            showForm
                          }
                          onClick={() =>
                            returnLoan(loan)
                          }
                        >
                          {returningId === loan.id
                            ? "Procesando..."
                            : "Registrar devolución"}
                        </button>
                      )}

                    </td>
                  )}

                </tr>
              );
            })}

            {visibleLoans.length === 0 && (
              <tr>
                <td
                  colSpan={canManage ? 8 : 7}
                  className="pa-catalog__empty"
                >
                  {totalLoans === 0
                    ? "No hay préstamos registrados."
                    : "No se encontraron préstamos con los filtros seleccionados."}
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </div>

      {/* Pagination controls */}

      <div className="pa-catalog__heading">

        <p>
          {filteredLoans.length > 0
            ? `Mostrando ${startIndex + 1}–${Math.min(
                startIndex + PAGE_SIZE,
                filteredLoans.length
              )} de ${filteredLoans.length} préstamos`
            : "No hay resultados"}
        </p>

        <div className="pa-form-actions">

          <button
            type="button"
            className="pa-secondary-button"
            disabled={currentPage <= 1}
            onClick={() =>
              setPage(currentPage - 1)
            }
          >
            ← Anterior
          </button>

          <span>
            {currentPage} / {totalPages}
          </span>

          <button
            type="button"
            className="pa-secondary-button"
            disabled={currentPage >= totalPages}
            onClick={() =>
              setPage(currentPage + 1)
            }
          >
            Siguiente →
          </button>

        </div>

      </div>

    </section>
  );
}