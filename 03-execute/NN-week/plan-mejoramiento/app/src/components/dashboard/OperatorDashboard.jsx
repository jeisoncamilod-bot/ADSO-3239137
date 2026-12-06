import { useEffect, useState } from "react";

import StatCard from "../ui/StatCard";

// =====================================================
// DASHBOARD CONFIGURATION
// =====================================================

const TIME_ZONE = "America/Bogota";

const REFRESH_INTERVAL = 30000;

const MAX_ACTIVE_LOANS = 3;

const RECENT_RECORDS_LIMIT = 5;

const DAY_IN_MILLISECONDS = 86400000;

// =====================================================
// DATE AND DATA HELPERS
// =====================================================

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

function getNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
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

function formatCurrentDate(currentTime) {
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: TIME_ZONE,
  }).format(new Date(currentTime));
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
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

// =====================================================
// OPERATIONAL QUICK ACTIONS
// =====================================================

function QuickActions({ onNavigate }) {
  const actions = [
    {
      id: "loans",
      icon: "⇄",
      title: "Registrar préstamo",
      description:
        "Gestiona la entrega de planos a los ingenieros.",
    },
    {
      id: "returns",
      icon: "↶",
      title: "Registrar devolución",
      description:
        "Recibe los planos y actualiza su disponibilidad.",
    },
    {
      id: "engineers",
      icon: "♙",
      title: "Gestionar ingenieros",
      description:
        "Consulta y actualiza los registros de ingenieros.",
    },
    {
      id: "catalog",
      icon: "▤",
      title: "Consultar inventario",
      description:
        "Verifica los planos disponibles para préstamo.",
    },
    {
      id: "reports",
      icon: "▥",
      title: "Consultar reportes",
      description:
        "Revisa los indicadores de gestión operativa.",
    },
  ];

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">
        <div>
          <h2>Acciones rápidas</h2>

          <p>
            Accede a las operaciones principales
            de la planoteca.
          </p>
        </div>
      </div>

      <div className="pa-operator-actions">

        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            className="pa-category-tile pa-operator-action"
            onClick={() => onNavigate(action.id)}
          >
            <span aria-hidden="true">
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

  const visibleLoans = overdueLoans.slice(
    0,
    RECENT_RECORDS_LIMIT
  );

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">

        <div>
          <h2>Préstamos vencidos</h2>

          <p>
            Documentos que requieren seguimiento
            prioritario.
          </p>
        </div>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onNavigate("returns")}
        >
          Gestionar devoluciones
        </button>

      </div>

      {overdueLoans.length > 0 && (
        <p
          className="pa-create-error"
          role="status"
        >
          Hay {overdueLoans.length} préstamos
          pendientes fuera del plazo establecido.
        </p>
      )}

      <div className="pa-catalog__table-wrap">

        <table className="pa-catalog__table">

          <thead>
            <tr>
              <th>Préstamo</th>
              <th>Plano</th>
              <th>Ingeniero</th>
              <th>Fecha límite</th>
              <th>Días de retraso</th>
              <th>Estado</th>
            </tr>
          </thead>

          <tbody>

            {visibleLoans.map((loan) => (
              <tr key={loan.id}>

                <td>
                  <strong>#{loan.id}</strong>
                </td>

                <td>
                  <strong>{getPlanCode(loan)}</strong>

                  <div>
                    <small>{getPlanTitle(loan)}</small>
                  </div>
                </td>

                <td>
                  {getEngineerName(loan, engineers)}
                </td>

                <td>
                  {formatDate(loan.due_at)}
                </td>

                <td>
                  {getDelayDays(loan, currentTime)}
                </td>

                <td>
                  <span className="pa-catalog__status is-unavailable">
                    Vencido
                  </span>
                </td>

              </tr>
            ))}

            {visibleLoans.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="pa-catalog__empty"
                >
                  No hay préstamos vencidos.
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </div>

      {overdueLoans.length > RECENT_RECORDS_LIMIT && (
        <small>
          Se muestran {RECENT_RECORDS_LIMIT} de{" "}
          {overdueLoans.length} préstamos vencidos.
        </small>
      )}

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
  const deadlineLimit =
    currentTime + 2 * DAY_IN_MILLISECONDS;

  const upcomingLoans = loans
    .filter((loan) => {
      const dueDate = getTimestamp(loan.due_at);

      return (
        !isReturned(loan) &&
        dueDate !== null &&
        dueDate >= currentTime &&
        dueDate <= deadlineLimit
      );
    })
    .sort(
      (first, second) =>
        getTimestamp(first.due_at) -
        getTimestamp(second.due_at)
    );

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">

        <div>
          <h2>Próximos vencimientos</h2>

          <p>
            Préstamos que vencen durante las
            próximas 48 horas.
          </p>
        </div>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onNavigate("loans")}
        >
          Consultar préstamos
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
              <th>Tiempo restante</th>
            </tr>
          </thead>

          <tbody>

            {upcomingLoans
              .slice(0, RECENT_RECORDS_LIMIT)
              .map((loan) => {
                const remainingHours = Math.ceil(
                  (
                    getTimestamp(loan.due_at) -
                    currentTime
                  ) / 3600000
                );

                return (
                  <tr key={loan.id}>

                    <td>#{loan.id}</td>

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

                    <td>
                      {remainingHours === 0
                        ? "Vence ahora"
                        : `${remainingHours} h`}
                    </td>

                  </tr>
                );
              })}

            {upcomingLoans.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="pa-catalog__empty"
                >
                  No hay vencimientos próximos.
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </div>

      {upcomingLoans.length > RECENT_RECORDS_LIMIT && (
        <small>
          Se muestran {RECENT_RECORDS_LIMIT} de{" "}
          {upcomingLoans.length} próximos vencimientos.
        </small>
      )}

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
  const recentLoans = [...loans]
    .sort(
      (first, second) =>
        (
          getTimestamp(second.loaned_at) ?? 0
        ) -
        (
          getTimestamp(first.loaned_at) ?? 0
        )
    )
    .slice(0, RECENT_RECORDS_LIMIT);

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">

        <div>
          <h2>Préstamos recientes</h2>

          <p>
            Últimas entregas registradas.
          </p>
        </div>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onNavigate("loans")}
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
              <th>Fecha de préstamo</th>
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

                  <td>#{loan.id}</td>

                  <td>
                    <strong>
                      {getPlanCode(loan)}
                    </strong>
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
                    <span
                      className={
                        status === "Vencido" ||
                        status === "Sin vencimiento verificable"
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
    .slice(0, RECENT_RECORDS_LIMIT);

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">

        <div>
          <h2>Devoluciones recientes</h2>

          <p>
            Últimos documentos recibidos
            en la planoteca.
          </p>
        </div>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onNavigate("returns")}
        >
          Ver historial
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
              const compliance =
                getReturnCompliance(loan);

              return (
                <tr key={loan.id}>

                  <td>#{loan.id}</td>

                  <td>
                    <strong>
                      {getPlanCode(loan)}
                    </strong>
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
                    <span
                      className={
                        compliance === "A tiempo"
                          ? "pa-catalog__status is-available"
                          : "pa-catalog__status is-unavailable"
                      }
                    >
                      {compliance}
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

  const restrictedEngineers = activeEngineers
    .map((engineer) => {
      const pendingLoans = loans.filter(
        (loan) =>
          String(loan.engineer_id) ===
            String(engineer.id) &&
          !isReturned(loan)
      );

      const overdueLoans = pendingLoans.filter(
        (loan) =>
          isOverdue(loan, currentTime)
      );

      const availableCapacity = Math.max(
        0,
        MAX_ACTIVE_LOANS - pendingLoans.length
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

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">

        <div>
          <h2>Ingenieros con restricciones</h2>

          <p>
            Ingenieros activos que alcanzaron
            el límite de préstamos o tienen
            documentos vencidos.
          </p>
        </div>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onNavigate("engineers")}
        >
          Gestionar ingenieros
        </button>

      </div>

      <div className="pa-catalog__table-wrap">

        <table className="pa-catalog__table">

          <thead>
            <tr>
              <th>Código</th>
              <th>Ingeniero</th>
              <th>Préstamos pendientes</th>
              <th>Vencidos</th>
              <th>Motivo</th>
            </tr>
          </thead>

          <tbody>

            {restrictedEngineers
              .slice(0, RECENT_RECORDS_LIMIT)
              .map((engineer) => (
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
                    {engineer.overdueLoans}
                  </td>

                  <td>
                    <span className="pa-catalog__status is-unavailable">

                      {engineer.overdueLoans > 0 &&
                      engineer.availableCapacity === 0
                        ? "Vencimientos y límite alcanzado"
                        : engineer.overdueLoans > 0
                          ? "Préstamos vencidos"
                          : "Límite alcanzado"}

                    </span>
                  </td>

                </tr>
              ))}

            {restrictedEngineers.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="pa-catalog__empty"
                >
                  No hay ingenieros activos con
                  estas restricciones.
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </div>

      {restrictedEngineers.length > RECENT_RECORDS_LIMIT && (
        <small>
          Se muestran {RECENT_RECORDS_LIMIT} de{" "}
          {restrictedEngineers.length} ingenieros
          con restricciones.
        </small>
      )}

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
      const category = categories.find(
        (item) =>
          String(item.id) ===
          String(plan.category_id)
      );

      const categoryName =
        plan.category?.name ||
        category?.name ||
        "";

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
        String(plan.category_id) === categoryId;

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

      <div className="pa-catalog__heading">

        <div>
          <h2>Consulta rápida de disponibilidad</h2>

          <p>
            Encuentra documentos habilitados
            para nuevos préstamos.
          </p>
        </div>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onNavigate("catalog")}
        >
          Abrir catálogo
        </button>

      </div>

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
        >
          Limpiar filtros
        </button>

      </div>

      <div className="pa-catalog__table-wrap">

        <table className="pa-catalog__table">

          <thead>
            <tr>
              <th>Código</th>
              <th>Plano</th>
              <th>Categoría</th>
              <th>Disponibles</th>
              <th>Estado</th>
            </tr>
          </thead>

          <tbody>

            {availablePlans
              .slice(0, RECENT_RECORDS_LIMIT)
              .map((plan) => {
                const category = categories.find(
                  (item) =>
                    String(item.id) ===
                    String(plan.category_id)
                );

                return (
                  <tr key={plan.id}>

                    <td>
                      <strong>{plan.code}</strong>
                    </td>

                    <td>{plan.title}</td>

                    <td>
                      {plan.category?.name ||
                        category?.name ||
                        "—"}
                    </td>

                    <td>
                      {getNumber(
                        plan.available_units
                      )}
                    </td>

                    <td>
                      <span className="pa-catalog__status is-available">
                        Disponible
                      </span>
                    </td>

                  </tr>
                );
              })}

            {availablePlans.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="pa-catalog__empty"
                >
                  No se encontraron planos disponibles
                  con los filtros seleccionados.
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </div>

      <small>
        Mostrando{" "}
        {Math.min(
          RECENT_RECORDS_LIMIT,
          availablePlans.length
        )}
        {" "}de {availablePlans.length}
        {" "}planos disponibles.
      </small>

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
      getReturnCompliance(loan) === "Fuera de plazo"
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

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">

        <div>
          <h2>Cumplimiento de devoluciones</h2>

          <p>
            Indicador histórico de puntualidad
            en la entrega de planos.
          </p>
        </div>

      </div>

      {percentage === null ? (
        <p>
          No hay devoluciones con fechas
          verificables para calcular el indicador.
        </p>
      ) : (
        <>

          <div className="pa-operator-compliance">

            <strong
              style={{
                fontSize: "36px",
                color: "#0d9488",
              }}
            >
              {percentage}%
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
                accentColor: "#0d9488",
              }}
            />

          </div>

          <div className="pa-category-grid">

            <StatCard
              title="A tiempo"
              value={onTimeReturns}
              description="Entregas dentro del plazo"
              icon="✓"
            />

            <StatCard
              title="Fuera de plazo"
              value={lateReturns}
              description="Entregas tardías"
              icon="!"
            />

          </div>

        </>
      )}

      {unknownReturns > 0 && (
        <small>
          {unknownReturns} devoluciones excluidas
          del cálculo por falta de fechas
          verificables.
        </small>
      )}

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
  const plans = Array.isArray(data.plans)
    ? data.plans
    : [];

  const categories = Array.isArray(data.categories)
    ? data.categories
    : [];

  const engineers = Array.isArray(data.engineers)
    ? data.engineers
    : [];

  const loans = Array.isArray(data.loans)
    ? data.loans
    : [];

  // ===================================================
  // DASHBOARD STATE
  // ===================================================

  const [currentTime, setCurrentTime] =
    useState(() => Date.now());

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // ===================================================
  // AUTOMATIC TIME UPDATE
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
  // ROLE VALIDATION
  // ===================================================

  const authorized =
    user?.role === "operator";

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
      total + getNumber(plan.available_units),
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
      getDateKey(getReturnDate(loan)) === today
  );

  const activeEngineers = engineers.filter(
    (engineer) => engineer.is_active
  );

  const upcomingLoans = pendingLoans.filter(
    (loan) => {
      const dueDate = getTimestamp(
        loan.due_at
      );

      return (
        dueDate !== null &&
        dueDate >= currentTime &&
        dueDate <=
          currentTime +
          2 * DAY_IN_MILLISECONDS
      );
    }
  );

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

      setCurrentTime(Date.now());

      setSuccess(
        "La información se actualizó correctamente."
      );

    } catch (err) {
      setError(
        err.message ||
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
            Gestiona los préstamos, las devoluciones
            y la disponibilidad documental desde
            tu panel operativo.
          </p>

          <small>
            {formatCurrentDate(currentTime)}
          </small>

        </div>

        <button
          type="button"
          onClick={() => navigateTo("loans")}
        >
          Gestionar préstamos →
        </button>

      </section>

      {/* Operational heading */}

      <div className="pa-catalog__heading">

        <div>

          <h2>Resumen operativo</h2>

          <p>
            Indicadores actuales de la planoteca.
          </p>

        </div>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={refreshDashboard}
          disabled={
            refreshing ||
            typeof onRefresh !== "function"
          }
        >
          {refreshing
            ? "Actualizando..."
            : "Actualizar información"}
        </button>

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

      {/* Operational indicators */}

      <section className="pa-stats-grid">

        <StatCard
          title="Préstamos de hoy"
          value={todayLoans.length}
          description="Entregas registradas durante el día"
          icon="⇄"
        />

        <StatCard
          title="Devoluciones de hoy"
          value={todayReturns.length}
          description="Documentos recibidos durante el día"
          icon="↶"
        />

        <StatCard
          title="Préstamos pendientes"
          value={pendingLoans.length}
          description="Documentos pendientes de entrega"
          icon="▤"
        />

        <StatCard
          title="Préstamos vencidos"
          value={overdueLoans.length}
          description="Requieren atención prioritaria"
          icon="!"
        />

        <StatCard
          title="Próximos vencimientos"
          value={upcomingLoans.length}
          description="Durante las próximas 48 horas"
          icon="◷"
        />

        <StatCard
          title="Planos disponibles"
          value={availablePlans.length}
          description="Referencias habilitadas con existencias"
          icon="▣"
        />

        <StatCard
          title="Unidades disponibles"
          value={availableUnits}
          description="Existencias para nuevos préstamos"
          icon="✓"
        />

        <StatCard
          title="Ingenieros activos"
          value={activeEngineers.length}
          description="Ingenieros habilitados"
          icon="♙"
        />

      </section>

      {/* Priority operational alerts */}

      {overdueLoans.length > 0 && (
        <section className="pa-panel pa-operator-alert">

          <h2>Atención prioritaria</h2>

          <p>
            Existen {overdueLoans.length} préstamos
            vencidos que requieren seguimiento.
            Revisa los documentos pendientes antes
            de continuar con nuevas entregas
            a los ingenieros afectados.
          </p>

          <button
            type="button"
            className="pa-primary-button"
            onClick={() => navigateTo("returns")}
          >
            Revisar devoluciones pendientes
          </button>

        </section>
      )}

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

      {/* Recent activity */}

      <RecentLoans
        loans={loans}
        engineers={engineers}
        currentTime={currentTime}
        onNavigate={navigateTo}
      />

      <RecentReturns
        loans={loans}
        engineers={engineers}
        onNavigate={navigateTo}
      />

      {/* Compliance indicator */}

      <OperationalCompliance
        loans={loans}
      />

      {/* Business rules information */}

      <section className="pa-panel">

        <h2>Reglas operativas</h2>

        <ul>
          <li>
            Cada ingeniero puede tener un máximo
            de tres préstamos pendientes.
          </li>

          <li>
            Los préstamos vencidos impiden registrar
            nuevos préstamos para el ingeniero afectado.
          </li>

          <li>
            Solo pueden prestarse planos activos
            con unidades disponibles.
          </li>

          <li>
            Las devoluciones deben registrarse
            para actualizar el inventario.
          </li>

          <li>
            La administración del inventario
            corresponde al administrador.
          </li>
        </ul>

        <small>
          Las reglas de negocio son verificadas
          por el servidor antes de registrar
          cualquier operación.
        </small>

      </section>

    </div>
  );
}