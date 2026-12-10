import { useEffect, useState } from "react";

import { getEngineerDashboard } from "../../services/engineer";

import {
  formatDateTime,
  isOverdue,
} from "../../utils/dates";

import StatCard from "../ui/StatCard";
import ErrorMessage from "../ui/ErrorMessage";
import LoadingState from "../ui/LoadingState";

// =====================================================
// LOAN STATUS
// =====================================================

function getLoanStatus(loan) {
  if (loan.loan_return) {
    return {
      label: "Devuelto",
      color: "#15803d",
    };
  }

  if (isOverdue(loan.due_at)) {
    return {
      label: "Vencido",
      color: "#dc2626",
    };
  }

  return {
    label: "Pendiente",
    color: "#d97706",
  };
}

// =====================================================
// PERSONAL LOAN TABLE
// =====================================================

function LoanTable({ loans, emptyMessage }) {
  if (loans.length === 0) {
    return (
      <p style={{ padding: "16px 0" }}>
        {emptyMessage}
      </p>
    );
  }

  return (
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
            <th>Código</th>
            <th>Plano</th>
            <th>Vencimiento</th>
            <th>Estado</th>
          </tr>
        </thead>

        <tbody>
          {loans.map((loan) => {
            const status = getLoanStatus(loan);

            return (
              <tr key={loan.id}>
                <td>
                  {loan.plan_code_snapshot ||
                    loan.plan?.code ||
                    "—"}
                </td>

                <td>
                  {loan.plan_title_snapshot ||
                    loan.plan?.title ||
                    "Plano sin título"}
                </td>

                <td>
                  {formatDateTime(loan.due_at)}
                </td>

                <td>
                  <span
                    style={{
                      color: status.color,
                      fontWeight: 600,
                    }}
                  >
                    {status.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// =====================================================
// ENGINEER DASHBOARD
// =====================================================

export default function EngineerDashboard({
  onNavigate,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const result = await getEngineerDashboard({
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setData(result);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError.message ||
              "No fue posible cargar el panel."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => controller.abort();
  }, [revision]);

  function refreshDashboard() {
    setRevision((current) => current + 1);
  }

  if (loading && !data) {
    return (
      <LoadingState
        message="Cargando panel del ingeniero..."
      />
    );
  }

  if (error && !data) {
    return (
      <ErrorMessage
        title="No fue posible cargar el panel"
        message={error}
        onRetry={refreshDashboard}
      />
    );
  }

  if (!data) {
    return null;
  }

  const {
    engineer,
    statistics,
    recent_loans: recentLoans,
    pending_loans: pendingLoans,
    recent_returns: recentReturns,
  } = data;

  const maximum = Number(
    statistics.max_active_loans
  ) || 3;

  const active = Number(
    statistics.active_loans
  ) || 0;

  const capacity = Math.min(
    100,
    Math.max(0, (active / maximum) * 100)
  );

  const cards = [
    {
      title: "Total de préstamos",
      value: statistics.total_loans,
      description: "Historial personal",
      icon: "📋",
      variant: "info",
    },
    {
      title: "Préstamos pendientes",
      value: statistics.active_loans,
      description: "Planos por devolver",
      icon: "📁",
      variant: "warning",
    },
    {
      title: "Préstamos vencidos",
      value: statistics.overdue_loans,
      description: "Requieren atención",
      icon: "⏰",
      variant: "danger",
    },
    {
      title: "Devoluciones realizadas",
      value: statistics.completed_loans,
      description: "Préstamos finalizados",
      icon: "✓",
      variant: "success",
    },
    {
      title: "Próximos a vencer",
      value: statistics.upcoming_loans,
      description: "Durante las próximas 48 horas",
      icon: "📅",
      variant: "warning",
    },
    {
      title: "Cupos disponibles",
      value: statistics.available_slots,
      description: `Máximo ${maximum} préstamos`,
      icon: "📐",
      variant: "neutral",
    },
  ];

  const sectionStyle = {
    padding: "24px",
    border: "1px solid rgba(128, 128, 128, 0.25)",
    borderRadius: "12px",
  };

  return (
    <section
      aria-label="Panel del ingeniero"
      style={{
        display: "grid",
        gap: "24px",
      }}
    >
      {/* Dashboard heading */}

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
          <h1>Panel del ingeniero</h1>

          <p>
            Bienvenido, {engineer.full_name}.
          </p>

          <small>
            Código: {engineer.employee_code}
          </small>
        </div>

        <button
          type="button"
          onClick={refreshDashboard}
          disabled={loading}
        >
          {loading ? "Actualizando..." : "Actualizar"}
        </button>
      </header>

      {error && (
        <ErrorMessage
          message={error}
          onRetry={refreshDashboard}
        />
      )}

      {/* Personal statistics */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(210px, 1fr))",
          gap: "16px",
        }}
      >
        {cards.map((card) => (
          <StatCard
            key={card.title}
            {...card}
          />
        ))}
      </div>

      {/* Loan capacity */}

      <section style={sectionStyle}>
        <h2>Capacidad de préstamos</h2>

        <p>
          Tienes {active} de {maximum} préstamos
          activos.
        </p>

        <div
          role="progressbar"
          aria-label="Capacidad utilizada"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(capacity)}
          style={{
            height: "12px",
            borderRadius: "8px",
            background: "rgba(128, 128, 128, 0.2)",
            overflow: "hidden",
            margin: "16px 0",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${capacity}%`,
              background:
                capacity >= 100
                  ? "#dc2626"
                  : "#2563eb",
              borderRadius: "8px",
            }}
          />
        </div>

        <p
          style={{
            fontWeight: 600,
            color: statistics.can_borrow
              ? "#15803d"
              : "#dc2626",
          }}
        >
          {statistics.can_borrow
            ? "Habilitado para solicitar préstamos al planotecario."
            : "Actualmente no puedes solicitar nuevos préstamos."}
        </p>
      </section>

      {/* Quick navigation */}

      {typeof onNavigate === "function" && (
        <section style={sectionStyle}>
          <h2>Accesos rápidos</h2>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "12px",
              marginTop: "16px",
            }}
          >
            <button
              type="button"
              onClick={() => onNavigate("catalog")}
            >
              Consultar catálogo
            </button>

            <button
              type="button"
              onClick={() => onNavigate("loans")}
            >
              Mis préstamos
            </button>

            <button
              type="button"
              onClick={() => onNavigate("returns")}
            >
              Mis devoluciones
            </button>

            <button
              type="button"
              onClick={() => onNavigate("profile")}
            >
              Mi perfil
            </button>
          </div>
        </section>
      )}

      {/* Pending loans */}

      <section style={sectionStyle}>
        <h2>Préstamos pendientes</h2>

        <p>
          Consulta los planos que debes devolver.
        </p>

        <LoanTable
          loans={pendingLoans}
          emptyMessage="No tienes préstamos pendientes."
        />
      </section>

      {/* Recent activity */}

      <section style={sectionStyle}>
        <h2>Préstamos recientes</h2>

        <LoanTable
          loans={recentLoans}
          emptyMessage="No tienes préstamos registrados."
        />
      </section>

      {/* Recent returns */}

      <section style={sectionStyle}>
        <h2>Últimas devoluciones</h2>

        {recentReturns.length === 0 ? (
          <p>No tienes devoluciones registradas.</p>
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
                  <th>Código</th>
                  <th>Plano</th>
                  <th>Fecha de devolución</th>
                  <th>Estado</th>
                </tr>
              </thead>

              <tbody>
                {recentReturns.map((loan) => (
                  <tr key={loan.id}>
                    <td>
                      {loan.plan_code_snapshot}
                    </td>

                    <td>
                      {loan.plan_title_snapshot}
                    </td>

                    <td>
                      {formatDateTime(
                        loan.loan_return?.returned_at
                      )}
                    </td>

                    <td
                      style={{
                        color: "#15803d",
                        fontWeight: 600,
                      }}
                    >
                      Devuelto
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <small>
        Última actualización:{" "}
        {formatDateTime(data.generated_at)}
      </small>
    </section>
  );
}