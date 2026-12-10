import { useRef, useState } from "react";

import { apiRequest } from "../../services/auth";

import SearchInput from "../search/SearchInput";
import StatCard from "../ui/StatCard";

// =====================================================
// PLANS ARCHIVE
// ENGINEER MANAGEMENT MODULE
// =====================================================

const PAGE_SIZE = 10;

const EMPTY_FORM = {
  employee_code: "",
  full_name: "",
  email: "",
};

const DEFAULT_FILTERS = {
  search: "",
  status: "all",
};

const NUMBER_FORMATTER = new Intl.NumberFormat("es-CO");

const NAME_COLLATOR = new Intl.Collator("es", {
  sensitivity: "base",
});

// =====================================================
// GENERAL DATA HELPERS
// =====================================================

function getRecords(value) {
  return Array.isArray(value) ? value : [];
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatNumber(value) {
  return NUMBER_FORMATTER.format(value);
}

function isActiveEngineer(engineer) {
  return (
    engineer.is_active === true ||
    engineer.is_active === 1 ||
    engineer.is_active === "1"
  );
}

function getEngineerName(engineer) {
  return engineer.full_name || "Sin nombre";
}

function getEngineerInitials(engineer) {
  const name = String(engineer.full_name ?? "").trim();

  if (!name) {
    return "?";
  }

  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

// =====================================================
// ENGINEER STATISTICS
// =====================================================

function calculateStatistics(engineers) {
  const total = engineers.length;

  const active = engineers.filter(
    isActiveEngineer
  ).length;

  const inactive = total - active;

  const withEmail = engineers.filter(
    (engineer) =>
      String(engineer.email ?? "").trim() !== ""
  ).length;

  const withoutEmail = total - withEmail;

  const activePercentage =
    total > 0
      ? Math.round((active / total) * 100)
      : 0;

  return {
    total,
    active,
    inactive,
    withEmail,
    withoutEmail,
    activePercentage,
  };
}

// =====================================================
// SEARCH AND FILTER HELPERS
// =====================================================

function filterEngineers(engineers, filters) {
  const search = normalizeText(filters.search);

  return engineers
    .filter((engineer) => {
      const searchableText = normalizeText(
        [
          engineer.employee_code,
          engineer.full_name,
          engineer.email,
        ]
          .filter(Boolean)
          .join(" ")
      );

      const matchesSearch =
        searchableText.includes(search);

      const active = isActiveEngineer(engineer);

      const matchesStatus =
        filters.status === "all" ||
        (filters.status === "active" && active) ||
        (filters.status === "inactive" && !active);

      return matchesSearch && matchesStatus;
    })
    .sort((first, second) =>
      NAME_COLLATOR.compare(
        getEngineerName(first),
        getEngineerName(second)
      )
    );
}

// =====================================================
// ENGINEER FORM VALIDATION
// =====================================================

function validateEngineerForm(
  form,
  engineers,
  editingEngineer
) {
  const payload = {
    employee_code: form.employee_code.trim(),
    full_name: form.full_name.trim(),
    email: form.email.trim() || null,
  };

  if (!payload.employee_code) {
    throw new Error(
      "El código del empleado es obligatorio."
    );
  }

  if (!payload.full_name) {
    throw new Error(
      "El nombre completo es obligatorio."
    );
  }

  if (payload.employee_code.length > 60) {
    throw new Error(
      "El código no puede superar los 60 caracteres."
    );
  }

  if (payload.full_name.length > 180) {
    throw new Error(
      "El nombre no puede superar los 180 caracteres."
    );
  }

  if (payload.email) {
    if (payload.email.length > 180) {
      throw new Error(
        "El correo no puede superar los 180 caracteres."
      );
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(payload.email)) {
      throw new Error(
        "Ingresa un correo electrónico válido."
      );
    }
  }

  // Exclude the current engineer during editing.

  const otherEngineers = engineers.filter(
    (engineer) =>
      !editingEngineer ||
      String(engineer.id) !==
        String(editingEngineer.id)
  );

  // Prevent duplicate employee codes.

  const duplicateCode = otherEngineers.some(
    (engineer) =>
      String(engineer.employee_code ?? "").trim() ===
      payload.employee_code
  );

  if (duplicateCode) {
    throw new Error(
      "Ya existe un ingeniero registrado con ese código."
    );
  }

  // Prevent duplicate email addresses.

  if (payload.email) {
    const duplicateEmail = otherEngineers.some(
      (engineer) =>
        String(engineer.email ?? "").trim() ===
        payload.email
    );

    if (duplicateEmail) {
      throw new Error(
        "El correo electrónico ya está registrado."
      );
    }
  }

  return payload;
}

// =====================================================
// ENGINEER AVATAR COMPONENT
// =====================================================

function EngineerAvatar({ engineer }) {
  const active = isActiveEngineer(engineer);

  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "40px",
        height: "40px",
        minWidth: "40px",
        borderRadius: "12px",
        backgroundColor: active
          ? "#eff6ff"
          : "#f1f5f9",
        color: active
          ? "#1d4ed8"
          : "#64748b",
        fontSize: "13px",
        fontWeight: 700,
      }}
    >
      {getEngineerInitials(engineer)}
    </span>
  );
}

// =====================================================
// ENGINEER STATUS COMPONENT
// =====================================================

function EngineerStatus({ engineer }) {
  const active = isActiveEngineer(engineer);

  const color = active
    ? "#15803d"
    : "#b91c1c";

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
        padding: "6px 11px",
        borderRadius: "20px",
        backgroundColor: active
          ? "#dcfce7"
          : "#fee2e2",
        color,
        fontSize: "12px",
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: "7px",
          height: "7px",
          flexShrink: 0,
          borderRadius: "50%",
          backgroundColor: color,
        }}
      />

      {active ? "Activo" : "Inactivo"}
    </span>
  );
}

// =====================================================
// ENGINEER SUMMARY COMPONENT
// =====================================================

function EngineerSummary({ statistics }) {
  const indicators = [
    {
      title: "Ingenieros registrados",
      value: statistics.total,
      description: "Total de ingenieros registrados",
      icon: "♙",
      variant: "info",
    },
    {
      title: "Ingenieros activos",
      value: statistics.active,
      description: "Habilitados para solicitar planos",
      icon: "✓",
      variant: "success",
    },
    {
      title: "Ingenieros inactivos",
      value: statistics.inactive,
      description: "Sin acceso a nuevos préstamos",
      icon: "−",
      variant:
        statistics.inactive > 0
          ? "danger"
          : "neutral",
    },
    {
      title: "Sin correo registrado",
      value: statistics.withoutEmail,
      description: "Información de contacto pendiente",
      icon: "✉",
      variant:
        statistics.withoutEmail > 0
          ? "warning"
          : "success",
    },
  ];

  return (
    <section
      className="pa-stats-grid"
      aria-label="Estadísticas de ingenieros"
    >
      {indicators.map((indicator) => (
        <StatCard
          key={indicator.title}
          title={indicator.title}
          value={indicator.value}
          description={indicator.description}
          icon={indicator.icon}
          variant={indicator.variant}
        />
      ))}
    </section>
  );
}

// =====================================================
// ENGINEER AVAILABILITY SUMMARY
// =====================================================

function EngineerAvailability({ statistics }) {
  const percentage = statistics.activePercentage;

  return (
    <section
      aria-label="Distribución de ingenieros por estado"
      style={{
        padding: "20px",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        backgroundColor: "#f8fafc",
        marginBottom: "20px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "14px",
        }}
      >
        <div>
          <h3
            style={{
              margin: "0 0 5px",
              color: "#172b4d",
              fontSize: "16px",
            }}
          >
            Estado general de ingenieros
          </h3>

          <p
            style={{
              margin: 0,
              color: "#64748b",
              fontSize: "13px",
            }}
          >
            Distribución de registros activos e inactivos.
          </p>
        </div>

        <strong
          style={{
            color: "#15803d",
            fontSize: "24px",
          }}
        >
          {statistics.total > 0
            ? `${percentage}%`
            : "—"}
        </strong>
      </div>

      {statistics.total > 0 ? (
        <>
          <div
            role="img"
            aria-label={
              `${percentage}% de ingenieros activos`
            }
            style={{
              display: "flex",
              width: "100%",
              height: "12px",
              overflow: "hidden",
              borderRadius: "20px",
              backgroundColor: "#e2e8f0",
            }}
          >
            <div
              style={{
                width: `${percentage}%`,
                backgroundColor: "#16a34a",
              }}
            />

            <div
              style={{
                width: `${100 - percentage}%`,
                backgroundColor: "#dc2626",
              }}
            />
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "10px",
              marginTop: "12px",
              fontSize: "13px",
            }}
          >
            <span
              style={{
                color: "#15803d",
                fontWeight: 600,
              }}
            >
              ● {formatNumber(statistics.active)} activos
            </span>

            <span
              style={{
                color: "#b91c1c",
                fontWeight: 600,
              }}
            >
              ● {formatNumber(statistics.inactive)} inactivos
            </span>
          </div>
        </>
      ) : (
        <p
          style={{
            margin: 0,
            color: "#64748b",
            fontSize: "13px",
          }}
        >
          No hay ingenieros registrados para calcular
          la distribución.
        </p>
      )}
    </section>
  );
}

// =====================================================
// ENGINEER FORM COMPONENT
// =====================================================

function EngineerForm({
  form,
  editingEngineer,
  busy,
  error,
  onChange,
  onSubmit,
  onCancel,
}) {
  const isEditing = Boolean(editingEngineer);

  return (
    <section
      id="engineer-management-form"
      className="pa-panel pa-create-panel"
      aria-busy={busy}
      style={{
        borderLeft: "4px solid #2563eb",
        marginBottom: "20px",
      }}
    >
      <div className="pa-form-heading">
        <h2>
          {isEditing
            ? "Editar ingeniero"
            : "Registrar ingeniero"}
        </h2>

        <p>
          {isEditing
            ? "Actualiza la información del ingeniero seleccionado."
            : "Completa los datos para registrar un nuevo ingeniero."}
        </p>
      </div>

      {isEditing && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "14px",
            padding: "14px",
            marginBottom: "20px",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            backgroundColor: "#f8fafc",
          }}
        >
          <EngineerAvatar
            engineer={editingEngineer}
          />

          <div
            style={{
              flex: 1,
              minWidth: 0,
            }}
          >
            <strong>
              {getEngineerName(editingEngineer)}
            </strong>

            <small
              style={{
                display: "block",
                marginTop: "4px",
                color: "#64748b",
              }}
            >
              {editingEngineer.employee_code}
            </small>
          </div>

          <EngineerStatus
            engineer={editingEngineer}
          />
        </div>
      )}

      <form
        className="pa-create-form"
        onSubmit={onSubmit}
      >
        <label>
          Código del empleado *

          <input
            name="employee_code"
            type="text"
            placeholder="Ej. ENG-001"
            maxLength={60}
            required
            autoComplete="off"
            value={form.employee_code}
            onChange={onChange}
            disabled={busy}
          />

          <small
            style={{
              color: "#64748b",
            }}
          >
            Identificador único del ingeniero.
          </small>
        </label>

        <label>
          Nombre completo *

          <input
            name="full_name"
            type="text"
            placeholder="Nombres y apellidos"
            maxLength={180}
            required
            autoComplete="name"
            value={form.full_name}
            onChange={onChange}
            disabled={busy}
          />
        </label>

        <label className="pa-create-full">
          Correo electrónico

          <input
            name="email"
            type="email"
            placeholder="ingeniero@empresa.com"
            maxLength={180}
            autoComplete="email"
            value={form.email}
            onChange={onChange}
            disabled={busy}
          />

          <small
            style={{
              color: "#64748b",
            }}
          >
            Campo opcional. Permite registrar
            información de contacto.
          </small>
        </label>

        {!isEditing && (
          <div
            className="pa-create-full"
            role="note"
            style={{
              padding: "14px",
              borderRadius: "8px",
              border: "1px solid #bfdbfe",
              backgroundColor: "#eff6ff",
              color: "#1e40af",
              fontSize: "13px",
              lineHeight: 1.6,
            }}
          >
            Los nuevos ingenieros se registran
            inicialmente como activos. Las solicitudes
            de préstamo estarán sujetas a las reglas
            de negocio del sistema.
          </div>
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
            disabled={busy}
          >
            Cancelar
          </button>

          <button
            type="submit"
            className="pa-primary-button"
            disabled={busy}
          >
            {busy
              ? "Guardando..."
              : isEditing
                ? "Guardar cambios"
                : "Registrar ingeniero"}
          </button>
        </div>
      </form>
    </section>
  );
}

// =====================================================
// ENGINEER FILTERS COMPONENT
// REUSABLE SEARCH INPUT INTEGRATION
// =====================================================

function EngineerFilters({
  filters,
  totalCount,
  resultCount,
  onFilterChange,
  onClear,
}) {
  const hasActiveFilters =
    filters.search !== "" ||
    filters.status !== "all";

  return (
    <section
      aria-label="Búsqueda y filtros de ingenieros"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        padding: "18px",
        marginBottom: "20px",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        backgroundColor: "#f8fafc",
      }}
    >
      <div>
        <h3
          style={{
            margin: "0 0 6px",
            color: "#172b4d",
            fontSize: "16px",
          }}
        >
          Búsqueda y filtros
        </h3>

        <p
          style={{
            margin: 0,
            color: "#64748b",
            fontSize: "13px",
          }}
        >
          Localiza ingenieros mediante sus datos
          personales y su estado operativo.
        </p>
      </div>

      <SearchInput
        name="engineer-search"
        label="Buscar ingenieros"
        value={filters.search}
        onChange={(value) =>
          onFilterChange("search", value)
        }
        placeholder="Buscar por código, nombre o correo..."
        helperText="Ingresa cualquier dato del ingeniero."
        resultCount={resultCount}
        totalCount={totalCount}
        clearable
      />

      <div
        className="pa-catalog__filters"
        style={{
          margin: 0,
          alignItems: "end",
        }}
      >
        <label
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            color: "#334155",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          Estado del ingeniero

          <select
            value={filters.status}
            onChange={(event) =>
              onFilterChange(
                "status",
                event.target.value
              )
            }
          >
            <option value="all">
              Todos los estados
            </option>

            <option value="active">
              Ingenieros activos
            </option>

            <option value="inactive">
              Ingenieros inactivos
            </option>
          </select>
        </label>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={onClear}
          disabled={!hasActiveFilters}
          style={{
            minHeight: "42px",
          }}
        >
          Limpiar filtros
        </button>
      </div>
    </section>
  );
}

// =====================================================
// EMPTY ENGINEERS COMPONENT
// =====================================================

function EmptyEngineers({
  totalCount,
  hasActiveFilters,
  onClear,
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "12px",
        padding: "36px 20px",
        textAlign: "center",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "58px",
          height: "58px",
          borderRadius: "14px",
          backgroundColor: "#f1f5f9",
          color: "#64748b",
          fontSize: "28px",
        }}
      >
        ♙
      </span>

      <strong
        style={{
          color: "#334155",
          fontSize: "15px",
        }}
      >
        {totalCount === 0
          ? "No hay ingenieros registrados"
          : "No se encontraron resultados"}
      </strong>

      <p
        style={{
          margin: 0,
          color: "#64748b",
          fontSize: "13px",
        }}
      >
        {totalCount === 0
          ? "Los ingenieros registrados aparecerán en este listado."
          : "Modifica los filtros o realiza otra búsqueda."}
      </p>

      {hasActiveFilters && (
        <button
          type="button"
          className="pa-secondary-button"
          onClick={onClear}
        >
          Restablecer filtros
        </button>
      )}
    </div>
  );
}

// =====================================================
// ENGINEERS TABLE COMPONENT
// =====================================================

function EngineersTable({
  engineers,
  totalCount,
  canManage,
  managementDisabled,
  busyEngineerId,
  hasActiveFilters,
  onEdit,
  onToggleStatus,
  onClear,
}) {
  return (
    <div className="pa-catalog__table-wrap">
      <table
        className="pa-catalog__table"
        aria-label="Listado de ingenieros"
      >
        <thead>
          <tr>
            <th scope="col">Código</th>

            <th scope="col">Ingeniero</th>

            <th scope="col">Correo electrónico</th>

            <th scope="col">Estado</th>

            {canManage && (
              <th scope="col">Acciones</th>
            )}
          </tr>
        </thead>

        <tbody>
          {engineers.map((engineer) => {
            const active = isActiveEngineer(engineer);

            const processing =
              busyEngineerId === engineer.id;

            return (
              <tr key={engineer.id}>
                {/* Employee identification */}

                <td>
                  <strong
                    style={{
                      color: "#1d4ed8",
                    }}
                  >
                    {engineer.employee_code || "—"}
                  </strong>
                </td>

                {/* Engineer information */}

                <td>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    <EngineerAvatar
                      engineer={engineer}
                    />

                    <div>
                      <strong>
                        {getEngineerName(engineer)}
                      </strong>

                      <small
                        style={{
                          display: "block",
                          marginTop: "4px",
                          color: "#64748b",
                        }}
                      >
                        Ingeniero registrado
                      </small>
                    </div>
                  </div>
                </td>

                {/* Contact information */}

                <td>
                  {engineer.email ? (
                    <span
                      style={{
                        overflowWrap: "anywhere",
                      }}
                    >
                      {engineer.email}
                    </span>
                  ) : (
                    <span
                      style={{
                        display: "inline-block",
                        padding: "5px 9px",
                        borderRadius: "6px",
                        backgroundColor: "#fffbeb",
                        color: "#92400e",
                        fontSize: "12px",
                      }}
                    >
                      No registrado
                    </span>
                  )}
                </td>

                {/* Operational status */}

                <td>
                  <EngineerStatus
                    engineer={engineer}
                  />
                </td>

                {/* Management actions */}

                {canManage && (
                  <td>
                    <div
                      className="pa-form-actions"
                      style={{
                        flexWrap: "wrap",
                        gap: "8px",
                      }}
                    >
                      <button
                        type="button"
                        className="pa-secondary-button"
                        disabled={managementDisabled}
                        onClick={() => onEdit(engineer)}
                        aria-label={
                          `Editar a ${getEngineerName(engineer)}`
                        }
                      >
                        Editar
                      </button>

                      <button
                        type="button"
                        className="pa-secondary-button"
                        disabled={managementDisabled}
                        onClick={() =>
                          onToggleStatus(engineer)
                        }
                        aria-label={
                          `${active ? "Desactivar" : "Activar"} a ${getEngineerName(engineer)}`
                        }
                        style={{
                          color: active
                            ? "#b91c1c"
                            : "#15803d",
                          borderColor: active
                            ? "#fecaca"
                            : "#bbf7d0",
                          backgroundColor: "#ffffff",
                        }}
                      >
                        {processing
                          ? "Procesando..."
                          : active
                            ? "Desactivar"
                            : "Activar"}
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}

          {engineers.length === 0 && (
            <tr>
              <td
                colSpan={canManage ? 5 : 4}
                className="pa-catalog__empty"
              >
                <EmptyEngineers
                  totalCount={totalCount}
                  hasActiveFilters={hasActiveFilters}
                  onClear={onClear}
                />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// =====================================================
// ENGINEERS PAGINATION COMPONENT
// =====================================================

function EngineersPagination({
  currentPage,
  totalPages,
  totalRecords,
  startIndex,
  onPageChange,
}) {
  const firstRecord =
    totalRecords > 0
      ? startIndex + 1
      : 0;

  const lastRecord = Math.min(
    startIndex + PAGE_SIZE,
    totalRecords
  );

  return (
    <div
      className="pa-catalog__heading"
      style={{
        marginTop: "20px",
      }}
    >
      <p
        style={{
          color: "#64748b",
          fontSize: "13px",
        }}
      >
        {totalRecords > 0
          ? `Mostrando ${formatNumber(firstRecord)}–${formatNumber(lastRecord)} de ${formatNumber(totalRecords)} ingenieros`
          : "No hay resultados para mostrar"}
      </p>

      <nav
        className="pa-form-actions"
        aria-label="Paginación de ingenieros"
      >
        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(1)}
          aria-label="Primera página"
        >
          «
        </button>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage <= 1}
          onClick={() =>
            onPageChange(currentPage - 1)
          }
        >
          ← Anterior
        </button>

        <span
          aria-live="polite"
          style={{
            padding: "8px 12px",
            color: "#334155",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          {currentPage} / {totalPages}
        </span>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage >= totalPages}
          onClick={() =>
            onPageChange(currentPage + 1)
          }
        >
          Siguiente →
        </button>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(totalPages)}
          aria-label="Última página"
        >
          »
        </button>
      </nav>
    </div>
  );
}

// =====================================================
// MAIN ENGINEERS COMPONENT
// =====================================================

export default function Engineers({
  engineers = [],
  onRefresh,
  canOperate = false,
}) {
  // ===================================================
  // NORMALIZED APPLICATION DATA
  // ===================================================

  const engineerRecords = getRecords(engineers);

  const canManage =
    canOperate &&
    typeof onRefresh === "function";

  // ===================================================
  // FORM STATE
  // ===================================================

  const [form, setForm] = useState({
    ...EMPTY_FORM,
  });

  const [showForm, setShowForm] =
    useState(false);

  const [editingEngineer, setEditingEngineer] =
    useState(null);

  const [formError, setFormError] =
    useState("");

  // ===================================================
  // FILTER STATE
  // ===================================================

  const [filters, setFilters] = useState({
    ...DEFAULT_FILTERS,
  });

  const [page, setPage] =
    useState(1);

  // ===================================================
  // OPERATION STATE
  // ===================================================

  const [busy, setBusy] =
    useState(false);

  const [busyEngineerId, setBusyEngineerId] =
    useState(null);

  const [refreshing, setRefreshing] =
    useState(false);

  const [refreshRequired, setRefreshRequired] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // Prevent overlapping operations.

  const operationRef = useRef(false);

  const formContainerRef = useRef(null);

  // ===================================================
  // ENGINEER STATISTICS
  // ===================================================

  const statistics = calculateStatistics(
    engineerRecords
  );

  // ===================================================
  // FILTERED COLLECTION
  // ===================================================

  const filteredEngineers = filterEngineers(
    engineerRecords,
    filters
  );

  const hasActiveFilters =
    filters.search !== "" ||
    filters.status !== "all";

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredEngineers.length / PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    Math.max(page, 1),
    totalPages
  );

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visibleEngineers =
    filteredEngineers.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );

  const managementDisabled =
    busy ||
    refreshing ||
    refreshRequired ||
    showForm;

  // ===================================================
  // FILTER MANAGEMENT
  // ===================================================

  function handleFilterChange(field, value) {
    setFilters((current) => ({
      ...current,
      [field]: value,
    }));

    setPage(1);
  }

  function clearFilters() {
    setFilters({
      ...DEFAULT_FILTERS,
    });

    setPage(1);
  }

  // ===================================================
  // FORM FIELD MANAGEMENT
  // ===================================================

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setFormError("");
  }

  function scrollToForm() {
    window.requestAnimationFrame(() => {
      formContainerRef.current?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    });
  }

  // ===================================================
  // CREATE FORM MANAGEMENT
  // ===================================================

  function openCreateForm() {
    if (
      !canManage ||
      operationRef.current ||
      managementDisabled
    ) {
      return;
    }

    setEditingEngineer(null);

    setForm({
      ...EMPTY_FORM,
    });

    setError("");
    setFormError("");
    setSuccess("");
    setShowForm(true);

    scrollToForm();
  }

  // ===================================================
  // EDIT FORM MANAGEMENT
  // ===================================================

  function openEditForm(engineer) {
    if (
      !canManage ||
      operationRef.current ||
      managementDisabled
    ) {
      return;
    }

    setEditingEngineer(engineer);

    setForm({
      employee_code: engineer.employee_code ?? "",
      full_name: engineer.full_name ?? "",
      email: engineer.email ?? "",
    });

    setError("");
    setFormError("");
    setSuccess("");
    setShowForm(true);

    scrollToForm();
  }

  function resetForm() {
    setShowForm(false);
    setEditingEngineer(null);
    setFormError("");

    setForm({
      ...EMPTY_FORM,
    });
  }

  function closeForm() {
    if (operationRef.current) {
      return;
    }

    resetForm();
  }

  // ===================================================
  // ENGINEER DATA SYNCHRONIZATION
  // ===================================================

  async function reloadEngineers() {
    if (typeof onRefresh !== "function") {
      return false;
    }

    setRefreshing(true);

    try {
      await onRefresh();

      setRefreshRequired(false);
      setError("");

      return true;
    } catch {
      setRefreshRequired(true);

      setError(
        "No fue posible actualizar el listado. Recarga la información antes de realizar otra operación."
      );

      return false;
    } finally {
      setRefreshing(false);
    }
  }

  // ===================================================
  // MANUAL REFRESH
  // ===================================================

  async function handleManualRefresh() {
    if (
      operationRef.current ||
      showForm ||
      typeof onRefresh !== "function"
    ) {
      return;
    }

    operationRef.current = true;

    setError("");
    setSuccess("");

    try {
      const updated = await reloadEngineers();

      if (updated) {
        setSuccess(
          "El listado de ingenieros se actualizó correctamente."
        );
      }
    } finally {
      operationRef.current = false;
    }
  }

  // ===================================================
  // CREATE AND UPDATE ENGINEERS
  // ===================================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (
      !canManage ||
      !showForm ||
      operationRef.current ||
      refreshRequired
    ) {
      return;
    }

    let payload;

    // Validate the form before sending the request.

    try {
      payload = validateEngineerForm(
        form,
        engineerRecords,
        editingEngineer
      );
    } catch (err) {
      setFormError(
        err?.message ||
          "Verifica los datos ingresados."
      );

      return;
    }

    operationRef.current = true;

    setBusy(true);
    setError("");
    setFormError("");
    setSuccess("");

    const isEditing = Boolean(editingEngineer);

    const endpoint = isEditing
      ? `/engineers/${editingEngineer.id}`
      : "/engineers";

    const method = isEditing
      ? "PATCH"
      : "POST";

    try {
      // Persist engineer information.

      await apiRequest(endpoint, {
        method,
        body: JSON.stringify(payload),
      });

      setSuccess(
        isEditing
          ? `El ingeniero ${payload.full_name} fue actualizado correctamente.`
          : `El ingeniero ${payload.full_name} fue registrado correctamente.`
      );

      resetForm();

      if (!isEditing) {
        clearFilters();
      }

      // Synchronize the application after persistence.

      await reloadEngineers();
    } catch (err) {
      setFormError(
        err?.message ||
          "No fue posible guardar el ingeniero."
      );

      if (err?.status === 409) {
        setRefreshRequired(true);
        resetForm();

        setError(
          "La información del ingeniero presenta un conflicto. Actualiza el listado e intenta nuevamente."
        );
      }
    } finally {
      setBusy(false);

      operationRef.current = false;
    }
  }

  // ===================================================
  // ACTIVATE AND DEACTIVATE ENGINEERS
  // ===================================================

  async function handleToggleStatus(engineer) {
    if (
      !canManage ||
      operationRef.current ||
      managementDisabled
    ) {
      return;
    }

    const nextStatus =
      !isActiveEngineer(engineer);

    const action = nextStatus
      ? "activar"
      : "desactivar";

    const engineerName =
      getEngineerName(engineer);

    const confirmationMessage = nextStatus
      ? `¿Deseas activar al ingeniero ${engineerName}?\n\nPodrá solicitar nuevos préstamos si cumple las reglas del sistema.`
      : `¿Deseas desactivar al ingeniero ${engineerName}?\n\nNo podrá solicitar nuevos préstamos mientras permanezca inactivo. Sus préstamos existentes y su historial se conservarán.`;

    const confirmed = window.confirm(
      confirmationMessage
    );

    if (!confirmed) {
      return;
    }

    operationRef.current = true;

    setBusy(true);
    setBusyEngineerId(engineer.id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/engineers/${engineer.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            is_active: nextStatus,
          }),
        }
      );

      setSuccess(
        nextStatus
          ? `El ingeniero ${engineerName} fue activado correctamente.`
          : `El ingeniero ${engineerName} fue desactivado correctamente.`
      );

      await reloadEngineers();
    } catch (err) {
      setError(
        err?.message ||
          `No fue posible ${action} al ingeniero.`
      );

      if (err?.status === 409) {
        setRefreshRequired(true);
      }
    } finally {
      setBusy(false);
      setBusyEngineerId(null);

      operationRef.current = false;
    }
  }

  // ===================================================
  // ENGINEERS MODULE INTERFACE
  // ===================================================

  return (
    <section
      className="pa-catalog"
      aria-busy={busy || refreshing}
    >
      {/* Module heading */}

      <div className="pa-catalog__heading">
        <div>
          <h2>Gestión de ingenieros</h2>

          <p>
            Administra los ingenieros autorizados
            para solicitar planos de ingeniería.
          </p>
        </div>

        <div
          className="pa-form-actions"
          style={{
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          {typeof onRefresh === "function" && (
            <button
              type="button"
              className="pa-secondary-button"
              onClick={handleManualRefresh}
              disabled={
                busy ||
                refreshing ||
                showForm
              }
            >
              {refreshing
                ? "Actualizando..."
                : "↻ Actualizar listado"}
            </button>
          )}

          {canManage && (
            <button
              type="button"
              className="pa-primary-button"
              onClick={
                showForm
                  ? closeForm
                  : openCreateForm
              }
              disabled={
                busy ||
                refreshing ||
                refreshRequired
              }
              aria-expanded={showForm}
              aria-controls={
                showForm
                  ? "engineer-management-form"
                  : undefined
              }
            >
              {showForm
                ? "Cerrar formulario"
                : "+ Nuevo ingeniero"}
            </button>
          )}
        </div>
      </div>

      {/* System error notifications */}

      {error && (
        <div
          className="pa-create-error"
          role="alert"
        >
          {error}
        </div>
      )}

      {/* Successful operation notifications */}

      {success && (
        <div
          className="pa-success-message"
          role="status"
        >
          ✓ {success}
        </div>
      )}

      {/* Data synchronization warning */}

      {refreshRequired && (
        <section
          role="status"
          style={{
            padding: "16px",
            marginBottom: "20px",
            border: "1px solid #fde68a",
            borderRadius: "10px",
            backgroundColor: "#fffbeb",
            color: "#92400e",
          }}
        >
          <strong>
            Listado pendiente de actualización
          </strong>

          <p
            style={{
              fontSize: "13px",
              lineHeight: 1.6,
            }}
          >
            Los datos mostrados podrían estar
            desactualizados. Las operaciones de
            gestión permanecerán bloqueadas hasta
            actualizar correctamente la información.
          </p>

          <button
            type="button"
            className="pa-secondary-button"
            onClick={handleManualRefresh}
            disabled={
              busy ||
              refreshing ||
              showForm
            }
          >
            {refreshing
              ? "Actualizando..."
              : "Reintentar actualización"}
          </button>
        </section>
      )}

      {/* Engineer statistics */}

      <div
        style={{
          marginBottom: "20px",
        }}
      >
        <EngineerSummary
          statistics={statistics}
        />
      </div>

      {/* Engineer status distribution */}

      <EngineerAvailability
        statistics={statistics}
      />

      {/* Registration and editing form */}

      {showForm && canManage && (
        <div
          ref={formContainerRef}
          style={{
            scrollMarginTop: "120px",
          }}
        >
          <EngineerForm
            form={form}
            editingEngineer={editingEngineer}
            busy={busy}
            error={formError}
            onChange={handleChange}
            onSubmit={handleSubmit}
            onCancel={closeForm}
          />
        </div>
      )}

      {/* Search and filters */}

      <EngineerFilters
        filters={filters}
        totalCount={statistics.total}
        resultCount={filteredEngineers.length}
        onFilterChange={handleFilterChange}
        onClear={clearFilters}
      />

      {/* Engineers information table */}

      <EngineersTable
        engineers={visibleEngineers}
        totalCount={statistics.total}
        canManage={canManage}
        managementDisabled={managementDisabled}
        busyEngineerId={busyEngineerId}
        hasActiveFilters={hasActiveFilters}
        onEdit={openEditForm}
        onToggleStatus={handleToggleStatus}
        onClear={clearFilters}
      />

      {/* Pagination controls */}

      <EngineersPagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalRecords={filteredEngineers.length}
        startIndex={startIndex}
        onPageChange={setPage}
      />
    </section>
  );
}