import { useEffect, useMemo, useState } from "react";

import {
  getEngineerLoans,
  getEngineerLoan,
} from "../../services/engineer";

import {
  formatDateTime,
  isOverdue,
  getDelayDays,
} from "../../utils/dates";

import SearchInput from "../search/SearchInput";
import StatCard from "../ui/StatCard";
import ErrorMessage from "../ui/ErrorMessage";
import LoadingState from "../ui/LoadingState";

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
  { value: "all", label: "Todos los préstamos" },
  { value: "open", label: "Pendientes" },
  { value: "overdue", label: "Vencidos" },
  { value: "closed", label: "Devueltos" },
];

const STATUS_CONFIG = {
  open: {
    label: "Pendiente",
    color: "#92400e",
    background: "#fef3c7",
  },
  overdue: {
    label: "Vencido",
    color: "#991b1b",
    background: "#fee2e2",
  },
  closed: {
    label: "Devuelto",
    color: "#166534",
    background: "#dcfce7",
  },
};

const SECTION_STYLE = {
  padding: "24px",
  border: "1px solid rgba(128, 128, 128, 0.25)",
  borderRadius: "12px",
};

// =====================================================
// LOAN UTILITIES
// =====================================================

function getLoanStatus(loan) {
  if (loan.loan_return) {
    return "closed";
  }

  if (isOverdue(loan.due_at)) {
    return "overdue";
  }

  return "open";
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
    "Plano sin título"
  );
}

function getCategoryName(loan) {
  return (
    loan.category_name_snapshot ||
    loan.plan?.category?.name ||
    "Sin categoría"
  );
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchesSearch(loan, search) {
  const query = normalizeText(search);

  if (!query) {
    return true;
  }

  const content = normalizeText([
    loan.id,
    getPlanCode(loan),
    getPlanTitle(loan),
    getCategoryName(loan),
    STATUS_CONFIG[getLoanStatus(loan)].label,
  ].join(" "));

  return query
    .split(/\s+/)
    .every((word) => content.includes(word));
}

// =====================================================
// STATUS BADGE
// =====================================================

function StatusBadge({ loan }) {
  const status = STATUS_CONFIG[getLoanStatus(loan)];

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "5px 12px",
        borderRadius: "20px",
        fontSize: "12px",
        fontWeight: 600,
        color: status.color,
        background: status.background,
        whiteSpace: "nowrap",
      }}
    >
      {status.label}
    </span>
  );
}

// =====================================================
// LOAN DETAILS
// =====================================================

function LoanDetails({
  loanId,
  onClose,
}) {
  const [loan, setLoan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDetails() {
      setLoading(true);
      setError("");

      try {
        const result = await getEngineerLoan(
          loanId,
          {
            signal: controller.signal,
          }
        );

        if (!controller.signal.aborted) {
          setLoan(result);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError.message ||
              "No fue posible consultar el préstamo."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadDetails();

    return () => controller.abort();
  }, [loanId, revision]);

  return (
    <section
      style={SECTION_STYLE}
      aria-label="Detalle del préstamo"
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <h2>Detalle del préstamo #{loanId}</h2>

        <button
          type="button"
          onClick={onClose}
        >
          Cerrar detalle
        </button>
      </header>

      {loading ? (
        <LoadingState
          message="Consultando préstamo..."
        />
      ) : error ? (
        <ErrorMessage
          message={error}
          onRetry={() => {
            setRevision((current) => current + 1);
          }}
        />
      ) : loan ? (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "20px",
              marginTop: "20px",
            }}
          >
            <div>
              <small>Código del plano</small>
              <p><strong>{getPlanCode(loan)}</strong></p>
            </div>

            <div>
              <small>Nombre del plano</small>
              <p><strong>{getPlanTitle(loan)}</strong></p>
            </div>

            <div>
              <small>Categoría</small>
              <p>{getCategoryName(loan)}</p>
            </div>

            <div>
              <small>Estado</small>
              <p><StatusBadge loan={loan} /></p>
            </div>

            <div>
              <small>Fecha del préstamo</small>
              <p>{formatDateTime(loan.loaned_at)}</p>
            </div>

            <div>
              <small>Fecha de vencimiento</small>
              <p>{formatDateTime(loan.due_at)}</p>
            </div>

            <div>
              <small>Fecha de devolución</small>
              <p>
                {loan.loan_return
                  ? formatDateTime(
                      loan.loan_return.returned_at
                    )
                  : "Pendiente de devolución"}
              </p>
            </div>

            {getLoanStatus(loan) === "overdue" && (
              <div>
                <small>Días de retraso</small>

                <p
                  style={{
                    color: "#dc2626",
                    fontWeight: 600,
                  }}
                >
                  {getDelayDays(loan.due_at)} días
                </p>
              </div>
            )}
          </div>

          <p
            style={{
              marginTop: "20px",
              fontSize: "13px",
            }}
          >
            Este registro es de solo consulta.
            Las devoluciones deben ser gestionadas
            por el planotecario.
          </p>
        </>
      ) : null}
    </section>
  );
}

// =====================================================
// PERSONAL LOANS MODULE
// =====================================================

export default function EngineerLoans() {
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [selectedLoanId, setSelectedLoanId] =
    useState(null);

  const [revision, setRevision] = useState(0);

  // ===================================================
  // LOAD PERSONAL LOANS
  // ===================================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadLoans() {
      setLoading(true);
      setError("");

      try {
        const result = await getEngineerLoans(
          {},
          {
            signal: controller.signal,
          }
        );

        if (!controller.signal.aborted) {
          setLoans(result);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError.message ||
              "No fue posible cargar tus préstamos."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadLoans();

    return () => controller.abort();
  }, [revision]);

  // ===================================================
  // PERSONAL STATISTICS
  // ===================================================

  const statistics = useMemo(() => {
    let active = 0;
    let overdue = 0;
    let closed = 0;

    for (const loan of loans) {
      const currentStatus = getLoanStatus(loan);

      if (currentStatus === "closed") {
        closed += 1;
      } else {
        active += 1;

        if (currentStatus === "overdue") {
          overdue += 1;
        }
      }
    }

    return {
      total: loans.length,
      active,
      overdue,
      closed,
    };
  }, [loans]);

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const filteredLoans = useMemo(() => {
    return loans.filter((loan) => {
      const currentStatus = getLoanStatus(loan);

      const matchesStatus =
        status === "all" ||
        currentStatus === status ||
        (
          status === "open" &&
          currentStatus === "overdue"
        );

      return (
        matchesStatus &&
        matchesSearch(loan, search)
      );
    });
  }, [loans, search, status]);

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLoans.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const startIndex = (currentPage - 1) * PAGE_SIZE;

  const visibleLoans = filteredLoans.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  function handleSearch(value) {
    setSearch(value);
    setPage(1);
  }

  function handleStatus(value) {
    setStatus(value);
    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setStatus("all");
    setPage(1);
  }

  function refreshLoans() {
    setSelectedLoanId(null);
    setRevision((current) => current + 1);
  }

  // ===================================================
  // LOADING AND ERROR STATES
  // ===================================================

  if (loading && loans.length === 0) {
    return (
      <LoadingState
        message="Cargando tus préstamos..."
      />
    );
  }

  if (error && loans.length === 0) {
    return (
      <ErrorMessage
        title="No fue posible cargar los préstamos"
        message={error}
        onRetry={refreshLoans}
      />
    );
  }

  // ===================================================
  // MODULE RENDER
  // ===================================================

  return (
    <section
      aria-label="Mis préstamos"
      style={{
        display: "grid",
        gap: "24px",
      }}
    >
      {/* Page heading */}

      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div>
          <h1>Mis préstamos</h1>

          <p>
            Consulta tus planos prestados,
            vencimientos e historial personal.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshLoans}
          disabled={loading}
        >
          {loading ? "Actualizando..." : "Actualizar"}
        </button>
      </header>

      {error && (
        <ErrorMessage
          message={error}
          onRetry={refreshLoans}
        />
      )}

      {/* Statistics */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "16px",
        }}
      >
        <StatCard
          title="Total de préstamos"
          value={statistics.total}
          description="Historial personal"
          icon="📋"
          variant="info"
        />

        <StatCard
          title="Pendientes"
          value={statistics.active}
          description="Planos por devolver"
          icon="📁"
          variant="warning"
        />

        <StatCard
          title="Vencidos"
          value={statistics.overdue}
          description="Requieren atención"
          icon="⏰"
          variant="danger"
        />

        <StatCard
          title="Devueltos"
          value={statistics.closed}
          description="Préstamos finalizados"
          icon="✓"
          variant="success"
        />
      </div>

      {/* Search and status filters */}

      <section style={SECTION_STYLE}>
        <h2>Buscar préstamos</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(220px, 1fr))",
            alignItems: "end",
            gap: "16px",
            marginTop: "16px",
          }}
        >
          <SearchInput
            value={search}
            onChange={handleSearch}
            placeholder="Buscar por código, plano o categoría..."
            resultCount={filteredLoans.length}
            totalCount={loans.length}
          />

          <div>
            <label
              htmlFor="engineer-loan-status"
              style={{
                display: "block",
                marginBottom: "8px",
                fontWeight: 600,
              }}
            >
              Estado del préstamo
            </label>

            <select
              id="engineer-loan-status"
              value={status}
              onChange={(event) => {
                handleStatus(event.target.value);
              }}
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
              }}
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
          </div>

          <button
            type="button"
            onClick={clearFilters}
          >
            Limpiar filtros
          </button>
        </div>
      </section>

      {/* Personal loan records */}

      <section style={SECTION_STYLE}>
        <h2>Historial de préstamos</h2>

        <p>
          {filteredLoans.length} registros encontrados.
        </p>

        {visibleLoans.length === 0 ? (
          <div
            style={{
              padding: "32px 16px",
              textAlign: "center",
            }}
          >
            <h3>No se encontraron préstamos</h3>

            <p>
              {loans.length === 0
                ? "Todavía no tienes préstamos registrados."
                : "No hay resultados para los filtros seleccionados."}
            </p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                textAlign: "left",
              }}
            >
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Código</th>
                  <th>Plano</th>
                  <th>Categoría</th>
                  <th>Préstamo</th>
                  <th>Vencimiento</th>
                  <th>Estado</th>
                  <th>Detalle</th>
                </tr>
              </thead>

              <tbody>
                {visibleLoans.map((loan) => (
                  <tr key={loan.id}>
                    <td>#{loan.id}</td>

                    <td>{getPlanCode(loan)}</td>

                    <td>{getPlanTitle(loan)}</td>

                    <td>{getCategoryName(loan)}</td>

                    <td>
                      {formatDateTime(loan.loaned_at)}
                    </td>

                    <td>
                      {formatDateTime(loan.due_at)}
                    </td>

                    <td>
                      <StatusBadge loan={loan} />
                    </td>

                    <td>
                      <button
                        type="button"
                        aria-label={`Ver préstamo ${loan.id}`}
                        onClick={() => {
                          setSelectedLoanId(loan.id);
                        }}
                      >
                        Ver detalle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination controls */}

        {filteredLoans.length > 0 && (
          <footer
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "16px",
              marginTop: "24px",
            }}
          >
            <small>
              Mostrando {startIndex + 1} a{" "}
              {Math.min(
                startIndex + PAGE_SIZE,
                filteredLoans.length
              )}{" "}
              de {filteredLoans.length} registros.
            </small>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => {
                  setPage(currentPage - 1);
                }}
              >
                Anterior
              </button>

              <span>
                Página {currentPage} de {totalPages}
              </span>

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => {
                  setPage(currentPage + 1);
                }}
              >
                Siguiente
              </button>
            </div>
          </footer>
        )}
      </section>

      {/* Selected loan details */}

      {selectedLoanId !== null && (
        <LoanDetails
          key={selectedLoanId}
          loanId={selectedLoanId}
          onClose={() => setSelectedLoanId(null)}
        />
      )}
    </section>
  );
}