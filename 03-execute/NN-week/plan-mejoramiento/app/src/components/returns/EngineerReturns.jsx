import { useEffect, useMemo, useState } from "react";

import { getEngineerReturns } from "../../services/engineer";

import {
  formatDateTime,
  getReturnCompliance,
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

const COMPLIANCE_OPTIONS = [
  { value: "all", label: "Todas las devoluciones" },
  { value: "on_time", label: "A tiempo" },
  { value: "late", label: "Con retraso" },
  { value: "unknown", label: "Sin información" },
];

const COMPLIANCE_CONFIG = {
  on_time: {
    label: "A tiempo",
    color: "#166534",
    background: "#dcfce7",
  },

  late: {
    label: "Con retraso",
    color: "#991b1b",
    background: "#fee2e2",
  },

  unknown: {
    label: "Sin información",
    color: "#475569",
    background: "#e2e8f0",
  },
};

const SECTION_STYLE = {
  padding: "24px",
  border: "1px solid rgba(128, 128, 128, 0.25)",
  borderRadius: "12px",
};

const GRID_STYLE = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(200px, 1fr))",
  gap: "16px",
};

// =====================================================
// RETURN UTILITIES
// =====================================================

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

function getReturnedAt(loan) {
  return loan.loan_return?.returned_at ?? null;
}

function getCompliance(loan) {
  const compliance = getReturnCompliance(
    loan.due_at,
    getReturnedAt(loan)
  );

  return Object.hasOwn(
    COMPLIANCE_CONFIG,
    compliance
  )
    ? compliance
    : "unknown";
}

function getReturnDelay(loan) {
  if (getCompliance(loan) !== "late") {
    return 0;
  }

  return getDelayDays(
    loan.due_at,
    getReturnedAt(loan)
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

  const content = normalizeText(
    [
      loan.id,
      loan.loan_return?.id,
      getPlanCode(loan),
      getPlanTitle(loan),
      getCategoryName(loan),
      COMPLIANCE_CONFIG[getCompliance(loan)].label,
    ].join(" ")
  );

  return query
    .split(/\s+/)
    .every((word) => content.includes(word));
}

// =====================================================
// COMPLIANCE BADGE
// =====================================================

function ComplianceBadge({ loan }) {
  const config =
    COMPLIANCE_CONFIG[getCompliance(loan)];

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "5px 12px",
        borderRadius: "20px",
        fontSize: "12px",
        fontWeight: 600,
        color: config.color,
        background: config.background,
        whiteSpace: "nowrap",
      }}
    >
      {config.label}
    </span>
  );
}

// =====================================================
// RETURN DETAILS
// =====================================================

function ReturnDetails({ loan, onClose }) {
  const compliance = getCompliance(loan);
  const delay = getReturnDelay(loan);

  return (
    <section
      style={SECTION_STYLE}
      aria-label="Detalle de la devolución"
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
        <div>
          <h2>Detalle de la devolución</h2>

          <p>
            Préstamo #{loan.id}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
        >
          Cerrar detalle
        </button>
      </header>

      <div
        style={{
          ...GRID_STYLE,
          marginTop: "24px",
        }}
      >
        <div>
          <small>ID de devolución</small>

          <p>
            <strong>
              #{loan.loan_return?.id ?? "—"}
            </strong>
          </p>
        </div>

        <div>
          <small>Código del plano</small>

          <p>
            <strong>{getPlanCode(loan)}</strong>
          </p>
        </div>

        <div>
          <small>Nombre del plano</small>

          <p>{getPlanTitle(loan)}</p>
        </div>

        <div>
          <small>Categoría</small>

          <p>{getCategoryName(loan)}</p>
        </div>

        <div>
          <small>Fecha del préstamo</small>

          <p>{formatDateTime(loan.loaned_at)}</p>
        </div>

        <div>
          <small>Fecha límite de devolución</small>

          <p>{formatDateTime(loan.due_at)}</p>
        </div>

        <div>
          <small>Fecha real de devolución</small>

          <p>
            {formatDateTime(getReturnedAt(loan))}
          </p>
        </div>

        <div>
          <small>Cumplimiento</small>

          <p>
            <ComplianceBadge loan={loan} />
          </p>
        </div>

        <div>
          <small>Días de retraso</small>

          <p
            style={{
              fontWeight: 600,
              color:
                compliance === "late"
                  ? "#dc2626"
                  : "inherit",
            }}
          >
            {compliance === "unknown"
              ? "Sin información"
              : `${delay} ${delay === 1 ? "día" : "días"}`}
          </p>
        </div>
      </div>

      <p
        style={{
          marginTop: "24px",
          fontSize: "13px",
        }}
      >
        Este registro es de solo consulta.
        Las devoluciones son gestionadas
        exclusivamente por el personal autorizado.
      </p>
    </section>
  );
}

// =====================================================
// ENGINEER RETURNS MODULE
// =====================================================

export default function EngineerReturns() {
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [compliance, setCompliance] = useState("all");
  const [page, setPage] = useState(1);

  const [selectedLoanId, setSelectedLoanId] =
    useState(null);

  const [revision, setRevision] = useState(0);

  // ===================================================
  // LOAD PERSONAL RETURNS
  // ===================================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadReturns() {
      setLoading(true);
      setError("");

      try {
        const result = await getEngineerReturns({
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setReturns(result);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError.message ||
              "No fue posible cargar tus devoluciones."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadReturns();

    return () => controller.abort();
  }, [revision]);

  // ===================================================
  // RETURN STATISTICS
  // ===================================================

  const statistics = useMemo(() => {
    let onTime = 0;
    let late = 0;
    let unknown = 0;

    for (const loan of returns) {
      const currentCompliance = getCompliance(loan);

      if (currentCompliance === "on_time") {
        onTime += 1;
      } else if (currentCompliance === "late") {
        late += 1;
      } else {
        unknown += 1;
      }
    }

    const evaluated = onTime + late;

    const complianceRate =
      evaluated > 0
        ? Math.round((onTime / evaluated) * 100)
        : null;

    return {
      total: returns.length,
      onTime,
      late,
      unknown,
      evaluated,
      complianceRate,
    };
  }, [returns]);

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const filteredReturns = useMemo(() => {
    return returns.filter((loan) => {
      const matchesCompliance =
        compliance === "all" ||
        getCompliance(loan) === compliance;

      return (
        matchesCompliance &&
        matchesSearch(loan, search)
      );
    });
  }, [returns, search, compliance]);

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredReturns.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visibleReturns = filteredReturns.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const selectedLoan =
    returns.find(
      (loan) => loan.id === selectedLoanId
    ) ?? null;

  // ===================================================
  // EVENT HANDLERS
  // ===================================================

  function handleSearch(value) {
    setSearch(value);
    setPage(1);
    setSelectedLoanId(null);
  }

  function handleCompliance(value) {
    setCompliance(value);
    setPage(1);
    setSelectedLoanId(null);
  }

  function clearFilters() {
    setSearch("");
    setCompliance("all");
    setPage(1);
    setSelectedLoanId(null);
  }

  function refreshReturns() {
    setSelectedLoanId(null);
    setRevision((current) => current + 1);
  }

  function changePage(nextPage) {
    setPage(nextPage);
    setSelectedLoanId(null);
  }

  // ===================================================
  // LOADING AND ERROR STATES
  // ===================================================

  if (loading && returns.length === 0) {
    return (
      <LoadingState
        message="Cargando tus devoluciones..."
      />
    );
  }

  if (error && returns.length === 0) {
    return (
      <ErrorMessage
        title="No fue posible cargar las devoluciones"
        message={error}
        onRetry={refreshReturns}
      />
    );
  }

  // ===================================================
  // MODULE RENDER
  // ===================================================

  return (
    <section
      aria-label="Mis devoluciones"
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
          <h1>Mis devoluciones</h1>

          <p>
            Consulta tu historial de devoluciones
            y el cumplimiento de los plazos
            establecidos.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshReturns}
          disabled={loading}
        >
          {loading
            ? "Actualizando..."
            : "Actualizar"}
        </button>
      </header>

      {error && (
        <ErrorMessage
          message={error}
          onRetry={refreshReturns}
        />
      )}

      {/* Personal statistics */}

      <div style={GRID_STYLE}>
        <StatCard
          title="Total de devoluciones"
          value={statistics.total}
          description="Historial personal"
          icon="📋"
          variant="info"
        />

        <StatCard
          title="Devoluciones a tiempo"
          value={statistics.onTime}
          description="Dentro del plazo establecido"
          icon="✓"
          variant="success"
        />

        <StatCard
          title="Devoluciones tardías"
          value={statistics.late}
          description="Fuera del plazo establecido"
          icon="⏰"
          variant="danger"
        />

        <StatCard
          title="Cumplimiento"
          value={
            statistics.complianceRate === null
              ? "—"
              : `${statistics.complianceRate}%`
          }
          description="Sobre devoluciones evaluadas"
          icon="📊"
          variant="success"
        />
      </div>

      {/* Compliance overview */}

      <section style={SECTION_STYLE}>
        <h2>Indicador de cumplimiento</h2>

        {statistics.complianceRate === null ? (
          <p>
            Todavía no existen devoluciones
            con información suficiente para
            calcular el cumplimiento.
          </p>
        ) : (
          <>
            <p>
              Has realizado {statistics.onTime} de{" "}
              {statistics.evaluated} devoluciones
              evaluadas dentro del plazo.
            </p>

            <div
              role="progressbar"
              aria-label="Porcentaje de cumplimiento"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={
                statistics.complianceRate
              }
              style={{
                height: "14px",
                borderRadius: "8px",
                background:
                  "rgba(128, 128, 128, 0.2)",
                overflow: "hidden",
                margin: "16px 0",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width:
                    `${statistics.complianceRate}%`,
                  background: "#15803d",
                  borderRadius: "8px",
                }}
              />
            </div>

            <strong
              style={{
                fontSize: "24px",
                color: "#15803d",
              }}
            >
              {statistics.complianceRate}%
            </strong>
          </>
        )}

        {statistics.unknown > 0 && (
          <p
            style={{
              fontSize: "13px",
              marginTop: "12px",
            }}
          >
            {statistics.unknown} registros sin
            información suficiente fueron excluidos
            del cálculo.
          </p>
        )}
      </section>

      {/* Search and filters */}

      <section style={SECTION_STYLE}>
        <h2>Buscar devoluciones</h2>

        <div
          style={{
            ...GRID_STYLE,
            alignItems: "end",
            marginTop: "16px",
          }}
        >
          <SearchInput
            value={search}
            onChange={handleSearch}
            placeholder="Buscar por código, plano o categoría..."
            resultCount={filteredReturns.length}
            totalCount={returns.length}
          />

          <div>
            <label
              htmlFor="engineer-return-compliance"
              style={{
                display: "block",
                marginBottom: "8px",
                fontWeight: 600,
              }}
            >
              Cumplimiento
            </label>

            <select
              id="engineer-return-compliance"
              value={compliance}
              onChange={(event) => {
                handleCompliance(
                  event.target.value
                );
              }}
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
              }}
            >
              {COMPLIANCE_OPTIONS.map((option) => (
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

      {/* Return history */}

      <section style={SECTION_STYLE}>
        <h2>Historial de devoluciones</h2>

        <p>
          {filteredReturns.length} registros encontrados.
        </p>

        {visibleReturns.length === 0 ? (
          <div
            style={{
              padding: "32px 16px",
              textAlign: "center",
            }}
          >
            <h3>No se encontraron devoluciones</h3>

            <p>
              {returns.length === 0
                ? "Todavía no tienes devoluciones registradas."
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
                  <th>Vencimiento</th>
                  <th>Devolución</th>
                  <th>Cumplimiento</th>
                  <th>Retraso</th>
                  <th>Detalle</th>
                </tr>
              </thead>

              <tbody>
                {visibleReturns.map((loan) => {
                  const delay = getReturnDelay(loan);

                  return (
                    <tr key={loan.id}>
                      <td>
                        #{loan.loan_return?.id ?? "—"}
                      </td>

                      <td>{getPlanCode(loan)}</td>

                      <td>{getPlanTitle(loan)}</td>

                      <td>{getCategoryName(loan)}</td>

                      <td>
                        {formatDateTime(loan.due_at)}
                      </td>

                      <td>
                        {formatDateTime(
                          getReturnedAt(loan)
                        )}
                      </td>

                      <td>
                        <ComplianceBadge loan={loan} />
                      </td>

                      <td
                        style={{
                          color:
                            delay > 0
                              ? "#dc2626"
                              : "inherit",
                          fontWeight:
                            delay > 0 ? 600 : 400,
                        }}
                      >
                        {getCompliance(loan) === "unknown"
                          ? "—"
                          : `${delay} ${delay === 1 ? "día" : "días"}`}
                      </td>

                      <td>
                        <button
                          type="button"
                          aria-label={
                            `Ver devolución del préstamo ${loan.id}`
                          }
                          onClick={() => {
                            setSelectedLoanId(loan.id);
                          }}
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}

        {filteredReturns.length > 0 && (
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
                filteredReturns.length
              )}{" "}
              de {filteredReturns.length} registros.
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
                  changePage(currentPage - 1);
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
                  changePage(currentPage + 1);
                }}
              >
                Siguiente
              </button>
            </div>
          </footer>
        )}
      </section>

      {/* Selected return details */}

      {selectedLoan && (
        <ReturnDetails
          key={selectedLoan.id}
          loan={selectedLoan}
          onClose={() => {
            setSelectedLoanId(null);
          }}
        />
      )}
    </section>
  );
}