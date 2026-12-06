import { useEffect, useState } from "react";
import { apiRequest } from "../../services/auth";

// =====================================================
// MODULE CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const STATUS_LABELS = {
  pending: "Pendiente",
  overdue: "Vencido",
  on_time: "Devuelto a tiempo",
  late: "Devuelto fuera de plazo",
  unknown: "Devuelto sin fecha verificable",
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
  if (!value) {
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

function getReturnStatus(loan, currentTime) {
  if (!isReturned(loan)) {
    return isOverdue(loan, currentTime)
      ? "overdue"
      : "pending";
  }

  const returnedAt = getTimestamp(
    getReturnDate(loan)
  );

  const dueAt = getTimestamp(loan.due_at);

  if (returnedAt === null || dueAt === null) {
    return "unknown";
  }

  return returnedAt > dueAt
    ? "late"
    : "on_time";
}

function formatDate(value) {
  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "—";
  }

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(new Date(timestamp));
}

function getLocalDateKey(value) {
  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "America/Bogota",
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

function getDelayDays(loan, currentTime) {
  const dueAt = getTimestamp(loan.due_at);

  const referenceTime = isReturned(loan)
    ? getTimestamp(getReturnDate(loan))
    : currentTime;

  if (dueAt === null || referenceTime === null) {
    return null;
  }

  const difference = referenceTime - dueAt;

  return Math.max(
    0,
    Math.ceil(difference / 86400000)
  );
}

// =====================================================
// RETURN STATUS COMPONENT
// =====================================================

function ReturnStatus({ status }) {
  const negative =
    status === "overdue" ||
    status === "late" ||
    status === "unknown";

  return (
    <span
      className={
        `pa-catalog__status ${
          negative
            ? "is-unavailable"
            : "is-available"
        }`
      }
    >
      {STATUS_LABELS[status]}
    </span>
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
  // Navigation state

  const [view, setView] = useState("pending");

  // Filter state

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [page, setPage] = useState(1);

  // Operation state

  const [selectedLoan, setSelectedLoan] =
    useState(null);

  const [returningId, setReturningId] =
    useState(null);

  const [refreshRequired, setRefreshRequired] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Current time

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

  const busy =
    returningId !== null || refreshing;

  // ===================================================
  // RETURN STATISTICS
  // ===================================================

  const pendingLoans = loans.filter(
    (loan) => !isReturned(loan)
  );

  const overdueLoans = pendingLoans.filter(
    (loan) => isOverdue(loan, currentTime)
  );

  const returnedLoans = loans.filter(isReturned);

  const onTimeReturns = returnedLoans.filter(
    (loan) =>
      getReturnStatus(loan, currentTime) === "on_time"
  );

  const lateReturns = returnedLoans.filter(
    (loan) =>
      getReturnStatus(loan, currentTime) === "late"
  );

  const unknownReturns = returnedLoans.filter(
    (loan) =>
      getReturnStatus(loan, currentTime) === "unknown"
  );

  const today = getLocalDateKey(currentTime);

  const todayReturns = returnedLoans.filter(
    (loan) =>
      getLocalDateKey(getReturnDate(loan)) === today
  );

  // ===================================================
  // COLLECTION FILTERS
  // ===================================================

  const sourceLoans =
    view === "pending"
      ? pendingLoans
      : returnedLoans;

  const normalizedSearch = normalizeText(search);

  const invalidDateRange = Boolean(
    dateFrom &&
    dateTo &&
    dateFrom > dateTo
  );

  const filteredLoans = sourceLoans
    .filter((loan) => {
      const text = normalizeText(
        [
          loan.id,
          `#${loan.id}`,
          getPlanCode(loan),
          getPlanTitle(loan),
          getEngineerName(loan, engineers),
          loan.engineer?.employee_code,
          loan.category_name_snapshot,
        ]
          .filter(Boolean)
          .join(" ")
      );

      const matchesSearch =
        text.includes(normalizedSearch);

      const loanStatus = getReturnStatus(
        loan,
        currentTime
      );

      const matchesStatus =
        status === "all" ||
        status === loanStatus;

      const referenceDate =
        view === "pending"
          ? loan.due_at
          : getReturnDate(loan);

      const dateKey = getLocalDateKey(
        referenceDate
      );

      const matchesDate =
        !invalidDateRange &&
        (!dateFrom ||
          (dateKey && dateKey >= dateFrom)) &&
        (!dateTo ||
          (dateKey && dateKey <= dateTo));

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

      return (
        (getTimestamp(getReturnDate(second)) ?? 0) -
        (getTimestamp(getReturnDate(first)) ?? 0) ||
        Number(second.id) - Number(first.id)
      );
    });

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
  // FILTER MANAGEMENT
  // ===================================================

  function clearFilters() {
    setSearch("");
    setStatus("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  function changeView(nextView) {
    if (busy) {
      return;
    }

    setView(nextView);
    setSelectedLoan(null);
    setError("");
    setSuccess("");
    clearFilters();
  }

  function handleSearch(event) {
    setSearch(event.target.value);
    setPage(1);
  }

  function handleStatus(event) {
    setStatus(event.target.value);
    setPage(1);
  }

  function handleDateFrom(event) {
    setDateFrom(event.target.value);
    setPage(1);
  }

  function handleDateTo(event) {
    setDateTo(event.target.value);
    setPage(1);
  }

  // ===================================================
  // RETURN CONFIRMATION
  // ===================================================

  function openReturnConfirmation(loan) {
    if (
      !canManage ||
      busy ||
      refreshRequired ||
      isReturned(loan)
    ) {
      return;
    }

    setSelectedLoan(loan);
    setError("");
    setSuccess("");
  }

  function closeReturnConfirmation() {
    if (busy) {
      return;
    }

    setSelectedLoan(null);
    setError("");
  }

  // ===================================================
  // REFRESH APPLICATION DATA
  // ===================================================

  async function refreshReturns() {
    if (!canManage || busy) {
      return;
    }

    setRefreshing(true);
    setError("");

    try {
      await onRefresh();

      setRefreshRequired(false);
    } catch {
      setError(
        "No fue posible actualizar la información. Intenta nuevamente."
      );
    } finally {
      setRefreshing(false);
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
      refreshRequired ||
      !selectedLoan
    ) {
      return;
    }

    const currentLoan = loans.find(
      (loan) =>
        String(loan.id) === String(selectedLoan.id)
    );

    if (!currentLoan || isReturned(currentLoan)) {
      setError(
        "El préstamo ya no está disponible para devolución."
      );

      setSelectedLoan(null);
      return;
    }

    setReturningId(currentLoan.id);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest(
        `/loans/${currentLoan.id}/returns`,
        {
          method: "POST",
          body: JSON.stringify({}),
        }
      );

      const returnedAt =
        result?.data?.returned_at;

      const returnDate = returnedAt
        ? ` Fecha: ${formatDate(returnedAt)}.`
        : "";

      setSuccess(
        `Devolución del préstamo #${currentLoan.id} registrada correctamente.${returnDate}`
      );

      setSelectedLoan(null);

      // Synchronize inventory and loan history.

      try {
        await onRefresh();

        setRefreshRequired(false);
      } catch {
        setRefreshRequired(true);

        setError(
          "La devolución fue registrada, pero no se pudo actualizar el inventario. Actualiza la información antes de continuar."
        );
      }
    } catch (err) {
      setError(
        err.message ||
          "No fue posible registrar la devolución."
      );

      // A conflict may indicate outdated loan data.

      if (err.status === 409) {
        setSelectedLoan(null);
        setRefreshRequired(true);
      }
    } finally {
      setReturningId(null);
    }
  }

  // ===================================================
  // RETURNS INTERFACE
  // ===================================================

  return (
    <section className="pa-catalog">

      {/* Module heading */}

      <div className="pa-catalog__heading">
        <div>
          <h2>Gestión de devoluciones</h2>

          <p>
            Controla la entrega de planos,
            los vencimientos y el historial
            de devoluciones.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            className="pa-secondary-button"
            onClick={refreshReturns}
            disabled={busy}
          >
            {refreshing
              ? "Actualizando..."
              : "Actualizar información"}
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

      {/* Inventory synchronization warning */}

      {refreshRequired && (
        <section className="pa-panel">
          <h3>Actualización requerida</h3>

          <p>
            Actualiza los registros antes de
            realizar otra devolución.
          </p>

          <button
            type="button"
            className="pa-primary-button"
            onClick={refreshReturns}
            disabled={busy}
          >
            Actualizar registros
          </button>
        </section>
      )}

      {/* Return statistics */}

      <div className="pa-category-grid">

        <div className="pa-category-tile">
          <span aria-hidden="true">⇄</span>

          <div>
            <small>Pendientes de devolución</small>
            <h2>{pendingLoans.length}</h2>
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
            <small>Total de devoluciones</small>
            <h2>{returnedLoans.length}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <span aria-hidden="true">▦</span>

          <div>
            <small>Devoluciones de hoy</small>
            <h2>{todayReturns.length}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <span aria-hidden="true">✓</span>

          <div>
            <small>Devueltos a tiempo</small>
            <h2>{onTimeReturns.length}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <span aria-hidden="true">!</span>

          <div>
            <small>Devueltos fuera de plazo</small>
            <h2>{lateReturns.length}</h2>
          </div>
        </div>

      </div>

      {unknownReturns.length > 0 && (
        <p role="status">
          {unknownReturns.length} devoluciones
          no tienen fechas suficientes para
          determinar su puntualidad.
        </p>
      )}

      {/* View navigation */}

      <div
        className="pa-form-actions"
        role="group"
        aria-label="Vistas de devoluciones"
      >

        <button
          type="button"
          className={
            view === "pending"
              ? "pa-primary-button"
              : "pa-secondary-button"
          }
          aria-pressed={view === "pending"}
          onClick={() => changeView("pending")}
          disabled={busy}
        >
          Pendientes ({pendingLoans.length})
        </button>

        <button
          type="button"
          className={
            view === "history"
              ? "pa-primary-button"
              : "pa-secondary-button"
          }
          aria-pressed={view === "history"}
          onClick={() => changeView("history")}
          disabled={busy}
        >
          Historial ({returnedLoans.length})
        </button>

      </div>

      {/* Return confirmation form */}

      {selectedLoan && canManage && (
        <section className="pa-panel pa-create-panel">

          <div className="pa-form-heading">
            <h2>Confirmar devolución</h2>

            <p>
              Verifica la información del préstamo
              antes de registrar la entrega.
            </p>
          </div>

          <form
            className="pa-create-form"
            onSubmit={registerReturn}
          >

            <div className="pa-panel">

              <h3>Información del plano</h3>

              <p>
                <strong>Préstamo:</strong>
                {" "}#{selectedLoan.id}
              </p>

              <p>
                <strong>Código:</strong>
                {" "}{getPlanCode(selectedLoan)}
              </p>

              <p>
                <strong>Nombre:</strong>
                {" "}{getPlanTitle(selectedLoan)}
              </p>

              <p>
                <strong>Categoría:</strong>
                {" "}
                {selectedLoan.category_name_snapshot ||
                  selectedLoan.plan?.category?.name ||
                  "Sin categoría"}
              </p>

            </div>

            <div className="pa-panel">

              <h3>Información del préstamo</h3>

              <p>
                <strong>Ingeniero:</strong>
                {" "}
                {getEngineerName(
                  selectedLoan,
                  engineers
                )}
              </p>

              <p>
                <strong>Fecha de préstamo:</strong>
                {" "}
                {formatDate(selectedLoan.loaned_at)}
              </p>

              <p>
                <strong>Fecha límite:</strong>
                {" "}
                {formatDate(selectedLoan.due_at)}
              </p>

              <p>
                <strong>Estado:</strong>
                {" "}
                <ReturnStatus
                  status={getReturnStatus(
                    selectedLoan,
                    currentTime
                  )}
                />
              </p>

            </div>

            {isOverdue(
              selectedLoan,
              currentTime
            ) && (
              <p
                className="pa-create-error pa-create-full"
                role="alert"
              >
                Este préstamo está vencido.
                La devolución quedará registrada
                fuera del plazo establecido.
              </p>
            )}

            <p className="pa-create-full">
              Al confirmar la devolución,
              el servidor actualizará el inventario
              y conservará el historial del préstamo.
            </p>

            <div className="pa-form-actions pa-create-full">

              <button
                type="button"
                className="pa-secondary-button"
                onClick={closeReturnConfirmation}
                disabled={busy}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="pa-primary-button"
                disabled={busy || refreshRequired}
              >
                {returningId !== null
                  ? "Registrando devolución..."
                  : "Confirmar devolución"}
              </button>

            </div>

          </form>

        </section>
      )}

      {/* Collection heading */}

      <div className="pa-catalog__heading">
        <div>
          <h2>
            {view === "pending"
              ? "Préstamos pendientes de devolución"
              : "Historial de devoluciones"}
          </h2>

          <p>
            {view === "pending"
              ? "Consulta los planos que todavía deben ser entregados."
              : "Consulta las entregas realizadas y su cumplimiento."}
          </p>
        </div>

        <span>
          {filteredLoans.length} resultados
        </span>
      </div>

      {/* Search and status filters */}

      <div className="pa-catalog__filters">

        <input
          type="search"
          placeholder="Buscar préstamo, plano o ingeniero..."
          aria-label="Buscar devoluciones"
          value={search}
          onChange={handleSearch}
        />

        <select
          value={status}
          onChange={handleStatus}
          aria-label="Filtrar devoluciones por estado"
        >
          <option value="all">
            Todos los estados
          </option>

          {view === "pending" ? (
            <>
              <option value="pending">
                Pendientes sin vencer
              </option>

              <option value="overdue">
                Vencidos
              </option>
            </>
          ) : (
            <>
              <option value="on_time">
                Devueltos a tiempo
              </option>

              <option value="late">
                Devueltos fuera de plazo
              </option>

              <option value="unknown">
                Sin fecha verificable
              </option>
            </>
          )}
        </select>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={clearFilters}
        >
          Limpiar filtros
        </button>

      </div>

      {/* Date range filters */}

      <div className="pa-create-form">

        <label>
          {view === "pending"
            ? "Vencimiento desde"
            : "Devolución desde"}

          <input
            type="date"
            value={dateFrom}
            onChange={handleDateFrom}
          />
        </label>

        <label>
          {view === "pending"
            ? "Vencimiento hasta"
            : "Devolución hasta"}

          <input
            type="date"
            value={dateTo}
            onChange={handleDateTo}
          />
        </label>

      </div>

      {invalidDateRange && (
        <p
          className="pa-create-error"
          role="alert"
        >
          La fecha inicial no puede ser
          posterior a la fecha final.
        </p>
      )}

      {/* Returns table */}

      <div className="pa-catalog__table-wrap">

        <table className="pa-catalog__table">

          <thead>
            <tr>
              <th>Préstamo</th>
              <th>Plano</th>
              <th>Ingeniero</th>
              <th>Fecha límite</th>

              {view === "history" && (
                <th>Fecha de devolución</th>
              )}

              <th>Días de retraso</th>
              <th>Estado</th>

              {view === "pending" && canManage && (
                <th>Acciones</th>
              )}
            </tr>
          </thead>

          <tbody>

            {visibleLoans.map((loan) => {
              const loanStatus = getReturnStatus(
                loan,
                currentTime
              );

              const delayDays = getDelayDays(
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
                    {formatDate(loan.due_at)}
                  </td>

                  {view === "history" && (
                    <td>
                      {formatDate(
                        getReturnDate(loan)
                      )}
                    </td>
                  )}

                  <td>
                    {delayDays === null
                      ? "—"
                      : delayDays === 0
                        ? "Sin retraso"
                        : `${delayDays} ${
                            delayDays === 1
                              ? "día"
                              : "días"
                          }`}
                  </td>

                  <td>
                    <ReturnStatus
                      status={loanStatus}
                    />
                  </td>

                  {view === "pending" && canManage && (
                    <td>

                      <button
                        type="button"
                        className="pa-primary-button"
                        disabled={
                          busy ||
                          refreshRequired ||
                          selectedLoan !== null
                        }
                        onClick={() =>
                          openReturnConfirmation(loan)
                        }
                      >
                        {returningId === loan.id
                          ? "Procesando..."
                          : "Registrar devolución"}
                      </button>

                    </td>
                  )}

                </tr>
              );
            })}

            {visibleLoans.length === 0 && (
              <tr>
                <td
                  colSpan={
                    6 +
                    (view === "history" ? 1 : 0) +
                    (
                      view === "pending" && canManage
                        ? 1
                        : 0
                    )
                  }
                  className="pa-catalog__empty"
                >
                  {sourceLoans.length === 0
                    ? view === "pending"
                      ? "No hay préstamos pendientes de devolución."
                      : "No hay devoluciones registradas."
                    : "No se encontraron registros con los filtros seleccionados."}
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
              )} de ${filteredLoans.length} registros`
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