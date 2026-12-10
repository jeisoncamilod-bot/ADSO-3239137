import { useRef, useState } from "react";

import { apiRequest } from "../../services/auth";

import SearchInput from "../search/SearchInput";
import StatCard from "../ui/StatCard";

// =====================================================
// PLANS ARCHIVE
// DOCUMENT INVENTORY AND PLAN CATALOG
// =====================================================

const PAGE_SIZE = 10;

const DEFAULT_FILTERS = {
  search: "",
  category: "all",
  availability: "all",
};

const NUMBER_FORMATTER = new Intl.NumberFormat(
  "es-CO"
);

// =====================================================
// GENERAL DATA HELPERS
// =====================================================

function getRecords(value) {
  return Array.isArray(value)
    ? value
    : [];
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizeUnits(value) {
  const number = Number(value);

  return Number.isSafeInteger(number) &&
    number >= 0
    ? number
    : 0;
}

function formatNumber(value) {
  return NUMBER_FORMATTER.format(value);
}

// =====================================================
// INVENTORY BUSINESS HELPERS
// =====================================================

function getPlanTitle(plan) {
  return (
    plan.title ||
    plan.name ||
    "Sin nombre"
  );
}

function getCategoryName(plan, categories) {
  if (plan.category?.name) {
    return plan.category.name;
  }

  const category = categories.find(
    (item) =>
      String(item.id) ===
      String(plan.category_id)
  );

  return (
    category?.name ||
    "Sin categoría"
  );
}

function getAvailableUnits(plan) {
  return normalizeUnits(
    plan.available_units ??
      plan.available_quantity ??
      0
  );
}

function getTotalUnits(plan) {
  return normalizeUnits(
    plan.total_units
  );
}

function getBorrowedUnits(plan) {
  return Math.max(
    0,
    getTotalUnits(plan) -
      getAvailableUnits(plan)
  );
}

function isActivePlan(plan) {
  return plan.is_active !== false;
}

function getPlanStatus(plan) {
  if (!isActivePlan(plan)) {
    return {
      label: "Inactivo",
      variant: "neutral",
      color: "#475569",
      background: "#f1f5f9",
    };
  }

  if (getAvailableUnits(plan) > 0) {
    return {
      label: "Disponible",
      variant: "success",
      color: "#15803d",
      background: "#dcfce7",
    };
  }

  return {
    label: "Sin disponibilidad",
    variant: "danger",
    color: "#b91c1c",
    background: "#fee2e2",
  };
}

// =====================================================
// INVENTORY FILTER HELPERS
// =====================================================

function matchesAvailability(plan, availability) {
  const active = isActivePlan(plan);

  const availableUnits =
    getAvailableUnits(plan);

  switch (availability) {
    case "available":
      return active &&
        availableUnits > 0;

    case "unavailable":
      return active &&
        availableUnits === 0;

    case "inactive":
      return !active;

    default:
      return true;
  }
}

function filterPlans(
  plans,
  categories,
  filters
) {
  const normalizedSearch =
    normalizeText(filters.search);

  return plans.filter((plan) => {
    const searchableText =
      normalizeText(
        [
          plan.code,
          plan.name,
          plan.title,
          plan.description,
          getCategoryName(
            plan,
            categories
          ),
        ]
          .filter(Boolean)
          .join(" ")
      );

    const matchesSearch =
      searchableText.includes(
        normalizedSearch
      );

    const matchesCategory =
      filters.category === "all" ||
      String(plan.category_id) ===
        filters.category;

    return (
      matchesSearch &&
      matchesCategory &&
      matchesAvailability(
        plan,
        filters.availability
      )
    );
  });
}

// =====================================================
// INVENTORY STATISTICS
// =====================================================

function calculateInventoryStatistics(plans) {
  return plans.reduce(
    (statistics, plan) => {
      const active =
        isActivePlan(plan);

      const availableUnits =
        getAvailableUnits(plan);

      statistics.totalPlans += 1;

      statistics.totalUnits +=
        getTotalUnits(plan);

      statistics.borrowedUnits +=
        getBorrowedUnits(plan);

      if (active) {
        statistics.activePlans += 1;

        statistics.availableUnits +=
          availableUnits;

        if (availableUnits > 0) {
          statistics.availablePlans += 1;
        } else {
          statistics.unavailablePlans += 1;
        }
      } else {
        statistics.inactivePlans += 1;

        statistics.inactiveUnits +=
          availableUnits;
      }

      return statistics;
    },
    {
      totalPlans: 0,
      activePlans: 0,
      inactivePlans: 0,
      availablePlans: 0,
      unavailablePlans: 0,
      totalUnits: 0,
      availableUnits: 0,
      borrowedUnits: 0,
      inactiveUnits: 0,
    }
  );
}

// =====================================================
// STATUS INDICATOR COMPONENT
// =====================================================

function PlanStatus({ plan }) {
  const status = getPlanStatus(plan);

  return (
    <span
      data-variant={status.variant}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "6px 10px",
        borderRadius: "20px",
        fontSize: "12px",
        fontWeight: 600,
        color: status.color,
        backgroundColor:
          status.background,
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
          backgroundColor:
            status.color,
        }}
      />

      {status.label}
    </span>
  );
}

// =====================================================
// INVENTORY SUMMARY COMPONENT
// =====================================================

function InventorySummary({ statistics }) {
  const indicators = [
    {
      title: "Planos encontrados",
      value: statistics.totalPlans,
      description:
        "Referencias según los filtros",
      icon: "▤",
      variant: "info",
    },
    {
      title: "Unidades totales",
      value: statistics.totalUnits,
      description:
        "Existencias de los planos filtrados",
      icon: "▦",
      variant: "neutral",
    },
    {
      title: "Unidades disponibles",
      value: statistics.availableUnits,
      description:
        "Disponibles para nuevos préstamos",
      icon: "✓",
      variant:
        statistics.availableUnits > 0
          ? "success"
          : "warning",
    },
    {
      title: "Unidades prestadas",
      value: statistics.borrowedUnits,
      description:
        "Unidades actualmente en préstamo",
      icon: "⇄",
      variant:
        statistics.borrowedUnits > 0
          ? "warning"
          : "success",
    },
  ];

  return (
    <section
      aria-label="Resumen del inventario filtrado"
      className="pa-stats-grid"
    >
      {indicators.map((indicator) => (
        <StatCard
          key={indicator.title}
          title={indicator.title}
          value={indicator.value}
          description={
            indicator.description
          }
          icon={indicator.icon}
          variant={indicator.variant}
        />
      ))}

      {statistics.inactivePlans > 0 && (
        <StatCard
          title="Planos inactivos"
          value={statistics.inactivePlans}
          description="Referencias desactivadas"
          icon="—"
          variant="neutral"
        />
      )}
    </section>
  );
}

// =====================================================
// PLAN EDIT VALIDATION
// =====================================================

function validatePlanForm(
  form,
  categories,
  borrowedUnits
) {
  const payload = {
    code: form.code.trim(),
    title: form.title.trim(),
    description:
      form.description.trim() || null,
    category_id:
      Number(form.category_id),
    total_units:
      Number(form.total_units),
  };

  // Required fields.

  if (!payload.code || !payload.title) {
    throw new Error(
      "El código y el nombre son obligatorios."
    );
  }

  // Field length validation.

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

  // Category validation.

  if (
    !Number.isSafeInteger(
      payload.category_id
    ) ||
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

  // Inventory quantity validation.

  if (
    form.total_units === "" ||
    !Number.isSafeInteger(
      payload.total_units
    ) ||
    payload.total_units < 0
  ) {
    throw new Error(
      "Ingresa una cantidad de unidades válida."
    );
  }

  // Existing loan protection.

  if (payload.total_units < borrowedUnits) {
    throw new Error(
      `No puedes registrar menos de ${borrowedUnits} unidades porque existen préstamos activos.`
    );
  }

  return payload;
}

// =====================================================
// PLAN EDIT FORM
// =====================================================

function PlanEditForm({
  plan,
  categories,
  onCancel,
  onSaved,
}) {
  const [form, setForm] = useState({
    code: plan.code ?? "",
    title: getPlanTitle(plan),
    description: plan.description ?? "",
    category_id: String(
      plan.category_id ?? ""
    ),
    total_units: getTotalUnits(plan),
  });

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const submittingRef = useRef(false);

  const borrowedUnits =
    getBorrowedUnits(plan);

  // ===================================================
  // FORM FIELD MANAGEMENT
  // ===================================================

  function handleChange(event) {
    const { name, value } =
      event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setError("");
  }

  // ===================================================
  // FORM SUBMISSION
  // ===================================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;

    setSaving(true);
    setError("");

    let payload;

    try {
      payload = validatePlanForm(
        form,
        categories,
        borrowedUnits
      );

      await apiRequest(
        `/plans/${plan.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    } catch (err) {
      setError(
        err?.message ||
          "No fue posible actualizar el plano."
      );

      submittingRef.current = false;
      setSaving(false);

      return;
    }

    // The update was confirmed by the API.

    try {
      await onSaved(payload.code);
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  }

  // ===================================================
  // FORM INTERFACE
  // ===================================================

  return (
    <section
      className="pa-panel pa-create-panel"
      aria-busy={saving}
      style={{
        borderLeft:
          "4px solid #2563eb",
      }}
    >
      <div className="pa-form-heading">
        <h2>Editar plano</h2>

        <p>
          Actualiza la información
          del plano {plan.code}.
        </p>
      </div>

      {/* Inventory information */}

      <div
        className="pa-category-grid"
        style={{
          marginBottom: "20px",
        }}
      >
        <StatCard
          title="Unidades registradas"
          value={getTotalUnits(plan)}
          icon="▦"
          variant="info"
        />

        <StatCard
          title="Unidades disponibles"
          value={getAvailableUnits(plan)}
          icon="✓"
          variant="success"
        />

        <StatCard
          title="Unidades prestadas"
          value={borrowedUnits}
          icon="⇄"
          variant="warning"
        />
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
            maxLength={60}
            required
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
            maxLength={200}
            required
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
                value={String(category.id)}
              >
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Unidades totales

          <input
            name="total_units"
            type="number"
            min={borrowedUnits}
            step="1"
            required
            value={form.total_units}
            onChange={handleChange}
            disabled={saving}
          />

          <small
            style={{
              color: "#64748b",
            }}
          >
            Cantidad mínima permitida:{" "}
            {borrowedUnits} unidades.
          </small>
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

        {borrowedUnits > 0 && (
          <div
            className="pa-create-full"
            role="note"
            style={{
              padding: "12px",
              borderRadius: "8px",
              border:
                "1px solid #fde68a",
              backgroundColor:
                "#fffbeb",
              color: "#92400e",
              fontSize: "13px",
              lineHeight: 1.6,
            }}
          >
            Este plano tiene{" "}
            {borrowedUnits} unidades
            prestadas. No puedes reducir
            el inventario por debajo
            de esa cantidad.
          </div>
        )}

        {categories.length === 0 && (
          <p
            className="pa-create-error pa-create-full"
            role="status"
          >
            No hay categorías disponibles.
          </p>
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
            disabled={saving}
          >
            Cancelar
          </button>

          <button
            type="submit"
            className="pa-primary-button"
            disabled={
              saving ||
              categories.length === 0
            }
          >
            {saving
              ? "Guardando..."
              : "Guardar cambios"}
          </button>
        </div>
      </form>
    </section>
  );
}

// =====================================================
// CATALOG FILTERS COMPONENT
// SEARCH INPUT INTEGRATION
// =====================================================

function CatalogFilters({
  filters,
  categories,
  plans,
  resultCount,
  onFilterChange,
  onClear,
}) {
  const hasInactivePlans = plans.some(
    (plan) => !isActivePlan(plan)
  );

  const hasActiveFilters =
    filters.search !== "" ||
    filters.category !== "all" ||
    filters.availability !== "all";

  return (
    <section
      aria-label="Filtros del catálogo"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        padding: "18px",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        backgroundColor: "#f8fafc",
        marginBottom: "20px",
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
          Encuentra los documentos
          según su información y
          disponibilidad.
        </p>
      </div>

      {/* Reusable search component */}

      <SearchInput
        name="catalog-search"
        label="Buscar planos"
        value={filters.search}
        onChange={(value) =>
          onFilterChange(
            "search",
            value
          )
        }
        placeholder="Buscar código, nombre o categoría..."
        helperText="También puedes buscar por descripción."
        resultCount={resultCount}
        totalCount={plans.length}
        clearable
      />

      {/* Additional filters */}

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
            fontSize: "13px",
            fontWeight: 600,
            color: "#334155",
          }}
        >
          Categoría

          <select
            value={filters.category}
            onChange={(event) =>
              onFilterChange(
                "category",
                event.target.value
              )
            }
          >
            <option value="all">
              Todas las categorías
            </option>

            {categories.map((category) => (
              <option
                key={category.id}
                value={String(category.id)}
              >
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <label
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            fontSize: "13px",
            fontWeight: 600,
            color: "#334155",
          }}
        >
          Disponibilidad

          <select
            value={filters.availability}
            onChange={(event) =>
              onFilterChange(
                "availability",
                event.target.value
              )
            }
          >
            <option value="all">
              Todos los estados
            </option>

            <option value="available">
              Disponibles
            </option>

            <option value="unavailable">
              Sin disponibilidad
            </option>

            {(hasInactivePlans ||
              filters.availability ===
                "inactive") && (
              <option value="inactive">
                Inactivos
              </option>
            )}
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
// EMPTY CATALOG COMPONENT
// =====================================================

function EmptyCatalog({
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
          fontSize: "26px",
        }}
      >
        ▤
      </span>

      <strong
        style={{
          color: "#334155",
          fontSize: "15px",
        }}
      >
        {hasActiveFilters
          ? "No se encontraron resultados"
          : "No hay planos registrados"}
      </strong>

      <p
        style={{
          margin: 0,
          color: "#64748b",
          fontSize: "13px",
        }}
      >
        {hasActiveFilters
          ? "Intenta modificar los filtros o realizar otra búsqueda."
          : "El catálogo no contiene documentos para mostrar."}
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
// INVENTORY AVAILABILITY COMPONENT
// =====================================================

function AvailabilityIndicator({ plan }) {
  const totalUnits =
    getTotalUnits(plan);

  const availableUnits =
    getAvailableUnits(plan);

  const percentage =
    totalUnits > 0
      ? Math.min(
          100,
          (availableUnits / totalUnits) *
            100
        )
      : 0;

  const active = isActivePlan(plan);

  const color = !active
    ? "#64748b"
    : percentage >= 80
      ? "#15803d"
      : percentage >= 40
        ? "#b45309"
        : "#b91c1c";

  return (
    <div
      style={{
        minWidth: "100px",
      }}
    >
      <strong
        style={{
          color,
          fontSize: "14px",
        }}
      >
        {formatNumber(availableUnits)}
      </strong>

      {totalUnits > 0 && (
        <progress
          value={percentage}
          max={100}
          aria-label={
            `Existencias de ${plan.code || getPlanTitle(plan)}`
          }
          style={{
            display: "block",
            width: "100%",
            height: "7px",
            marginTop: "6px",
            accentColor: color,
          }}
        />
      )}

      {!active && (
        <small
          style={{
            display: "block",
            marginTop: "4px",
            color: "#64748b",
          }}
        >
          No prestable
        </small>
      )}
    </div>
  );
}

// =====================================================
// CATALOG TABLE COMPONENT
// =====================================================

function CatalogTable({
  plans,
  categories,
  canManage,
  editingPlan,
  busyPlanId,
  refreshRequired,
  hasActiveFilters,
  onEdit,
  onDeactivate,
  onClear,
}) {
  const managementDisabled =
    busyPlanId !== null ||
    editingPlan !== null ||
    refreshRequired;

  return (
    <div className="pa-catalog__table-wrap">
      <table
        className="pa-catalog__table"
        aria-label="Inventario de planos"
      >
        <thead>
          <tr>
            <th scope="col">Código</th>

            <th scope="col">Plano</th>

            <th scope="col">Categoría</th>

            <th scope="col">Total</th>

            <th scope="col">Disponibles</th>

            <th scope="col">Prestadas</th>

            <th scope="col">Estado</th>

            {canManage && (
              <th scope="col">
                Acciones
              </th>
            )}
          </tr>
        </thead>

        <tbody>
          {plans.map((plan) => {
            const borrowedUnits =
              getBorrowedUnits(plan);

            return (
              <tr key={plan.id}>
                {/* Plan identification */}

                <td>
                  <strong
                    style={{
                      color: "#1d4ed8",
                    }}
                  >
                    {plan.code || "—"}
                  </strong>
                </td>

                {/* Plan information */}

                <td>
                  <strong>
                    {getPlanTitle(plan)}
                  </strong>

                  {plan.description && (
                    <small
                      title={plan.description}
                      style={{
                        display: "block",
                        marginTop: "5px",
                        color: "#64748b",
                        maxWidth: "260px",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {plan.description}
                    </small>
                  )}
                </td>

                {/* Document category */}

                <td>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "5px 9px",
                      borderRadius: "6px",
                      backgroundColor:
                        "#f1f5f9",
                      color: "#475569",
                      fontSize: "12px",
                    }}
                  >
                    {getCategoryName(
                      plan,
                      categories
                    )}
                  </span>
                </td>

                {/* Total inventory */}

                <td>
                  {formatNumber(
                    getTotalUnits(plan)
                  )}
                </td>

                {/* Availability */}

                <td>
                  <AvailabilityIndicator
                    plan={plan}
                  />
                </td>

                {/* Borrowed units */}

                <td>
                  <strong
                    style={{
                      color:
                        borrowedUnits > 0
                          ? "#b45309"
                          : "#64748b",
                    }}
                  >
                    {formatNumber(
                      borrowedUnits
                    )}
                  </strong>
                </td>

                {/* Document status */}

                <td>
                  <PlanStatus plan={plan} />
                </td>

                {/* Administrative actions */}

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
                        onClick={() =>
                          onEdit(plan)
                        }
                        disabled={
                          managementDisabled
                        }
                        aria-label={
                          `Editar plano ${plan.code}`
                        }
                      >
                        Editar
                      </button>

                      {isActivePlan(plan) && (
                        <button
                          type="button"
                          className="pa-secondary-button"
                          onClick={() =>
                            onDeactivate(plan)
                          }
                          disabled={
                            managementDisabled
                          }
                          aria-label={
                            `Desactivar plano ${plan.code}`
                          }
                          style={{
                            color: "#b91c1c",
                            borderColor:
                              "#fecaca",
                            backgroundColor:
                              "#fff",
                          }}
                        >
                          {busyPlanId === plan.id
                            ? "Procesando..."
                            : "Desactivar"}
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}

          {/* Empty search results */}

          {plans.length === 0 && (
            <tr>
              <td
                colSpan={canManage ? 8 : 7}
                className="pa-catalog__empty"
              >
                <EmptyCatalog
                  hasActiveFilters={
                    hasActiveFilters
                  }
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
// PAGINATION COMPONENT
// =====================================================

function CatalogPagination({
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
          ? `Mostrando ${formatNumber(firstRecord)}–${formatNumber(lastRecord)} de ${formatNumber(totalRecords)} planos`
          : "No hay resultados para mostrar"}
      </p>

      <nav
        className="pa-form-actions"
        aria-label="Paginación del catálogo"
      >
        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage <= 1}
          onClick={() =>
            onPageChange(1)
          }
          aria-label="Primera página"
        >
          «
        </button>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={currentPage <= 1}
          onClick={() =>
            onPageChange(
              currentPage - 1
            )
          }
        >
          ← Anterior
        </button>

        <span
          aria-live="polite"
          style={{
            padding: "8px 12px",
            fontSize: "13px",
            fontWeight: 600,
            color: "#334155",
          }}
        >
          {currentPage} / {totalPages}
        </span>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={
            currentPage >= totalPages
          }
          onClick={() =>
            onPageChange(
              currentPage + 1
            )
          }
        >
          Siguiente →
        </button>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={
            currentPage >= totalPages
          }
          onClick={() =>
            onPageChange(totalPages)
          }
          aria-label="Última página"
        >
          »
        </button>
      </nav>
    </div>
  );
}

// =====================================================
// MAIN CATALOG COMPONENT
// =====================================================

export default function PlanCatalog({
  plans = [],
  categories = [],
  canManagePlans = false,
  onRefresh,
}) {
  // ===================================================
  // NORMALIZED APPLICATION DATA
  // ===================================================

  const planRecords =
    getRecords(plans);

  const categoryRecords =
    getRecords(categories);

  const canManage =
    canManagePlans &&
    typeof onRefresh === "function";

  // ===================================================
  // FILTER STATE
  // ===================================================

  const [filters, setFilters] =
    useState({
      ...DEFAULT_FILTERS,
    });

  const [page, setPage] =
    useState(1);

  // ===================================================
  // MANAGEMENT STATE
  // ===================================================

  const [editingPlan, setEditingPlan] =
    useState(null);

  const [busyPlanId, setBusyPlanId] =
    useState(null);

  const [refreshing, setRefreshing] =
    useState(false);

  const [
    refreshRequired,
    setRefreshRequired,
  ] = useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const operationRef = useRef(false);

  const editFormRef = useRef(null);

  // ===================================================
  // FILTERED COLLECTION
  // ===================================================

  const filteredPlans = filterPlans(
    planRecords,
    categoryRecords,
    filters
  );

  const hasActiveFilters =
    filters.search !== "" ||
    filters.category !== "all" ||
    filters.availability !== "all";

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredPlans.length / PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    Math.max(page, 1),
    totalPages
  );

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visiblePlans =
    filteredPlans.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );

  // ===================================================
  // INVENTORY STATISTICS
  // ===================================================

  const statistics =
    calculateInventoryStatistics(
      filteredPlans
    );

  // ===================================================
  // FILTER MANAGEMENT
  // ===================================================

  function handleFilterChange(
    field,
    value
  ) {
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
  // INVENTORY REFRESH
  // ===================================================

  async function reloadInventory() {
    if (
      typeof onRefresh !== "function"
    ) {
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
        "No fue posible actualizar el inventario. Recarga la información antes de realizar otra operación."
      );

      return false;
    } finally {
      setRefreshing(false);
    }
  }

  async function handleManualRefresh() {
    if (
      operationRef.current ||
      editingPlan !== null
    ) {
      return;
    }

    operationRef.current = true;

    try {
      const updated =
        await reloadInventory();

      if (updated) {
        setSuccess(
          "El inventario se actualizó correctamente."
        );
      }
    } finally {
      operationRef.current = false;
    }
  }

  // ===================================================
  // PLAN EDIT MANAGEMENT
  // ===================================================

  function openEditForm(plan) {
    if (
      !canManage ||
      operationRef.current ||
      editingPlan !== null ||
      refreshRequired
    ) {
      return;
    }

    setError("");
    setSuccess("");

    setEditingPlan(plan);

    window.requestAnimationFrame(() => {
      editFormRef.current?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    });
  }

  function closeEditForm() {
    setEditingPlan(null);
  }

  async function handlePlanSaved(code) {
    operationRef.current = true;

    setEditingPlan(null);

    setSuccess(
      `El plano ${code} se actualizó correctamente.`
    );

    try {
      await reloadInventory();
    } finally {
      operationRef.current = false;
    }
  }

  // ===================================================
  // PLAN DEACTIVATION
  // ===================================================

  async function handleDeactivate(plan) {
    if (
      !canManage ||
      operationRef.current ||
      editingPlan !== null ||
      refreshRequired ||
      !isActivePlan(plan)
    ) {
      return;
    }

    const confirmed = window.confirm(
      `¿Deseas desactivar el plano ${plan.code}?\n\n` +
      "No estará disponible para nuevos préstamos.\n" +
      "Los registros históricos se conservarán."
    );

    if (!confirmed) {
      return;
    }

    operationRef.current = true;

    setBusyPlanId(plan.id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/plans/${plan.id}`,
        {
          method: "DELETE",
        }
      );

      setSuccess(
        `El plano ${plan.code} fue desactivado correctamente.`
      );

      await reloadInventory();
    } catch (err) {
      setError(
        err?.message ||
          "No fue posible desactivar el plano."
      );

      if (err?.status === 409) {
        setRefreshRequired(true);
      }
    } finally {
      setBusyPlanId(null);

      operationRef.current = false;
    }
  }

  // ===================================================
  // CATALOG INTERFACE
  // ===================================================

  return (
    <section
      className="pa-catalog"
      aria-busy={refreshing}
    >
      {/* Catalog heading */}

      <div className="pa-catalog__heading">
        <div>
          <h2>Catálogo de planos</h2>

          <p>
            {canManage
              ? "Administra y controla el inventario documental."
              : "Consulta los documentos de ingeniería y su disponibilidad."}
          </p>
        </div>

        {typeof onRefresh === "function" && (
          <button
            type="button"
            className="pa-secondary-button"
            onClick={handleManualRefresh}
            disabled={
              refreshing ||
              busyPlanId !== null ||
              editingPlan !== null
            }
          >
            {refreshing
              ? "Actualizando..."
              : "↻ Actualizar inventario"}
          </button>
        )}
      </div>

      {/* Error notifications */}

      {error && (
        <div
          className="pa-create-error"
          role="alert"
        >
          {error}
        </div>
      )}

      {/* Success notifications */}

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
        <section
          role="status"
          style={{
            padding: "16px",
            borderRadius: "10px",
            border:
              "1px solid #fde68a",
            backgroundColor:
              "#fffbeb",
            color: "#92400e",
            marginBottom: "16px",
          }}
        >
          <strong>
            Inventario pendiente de actualización
          </strong>

          <p>
            Los datos mostrados podrían
            estar desactualizados.
            Las operaciones administrativas
            del catálogo permanecerán
            bloqueadas hasta actualizar
            la información.
          </p>

          <button
            type="button"
            className="pa-secondary-button"
            onClick={handleManualRefresh}
            disabled={refreshing}
          >
            {refreshing
              ? "Actualizando..."
              : "Reintentar actualización"}
          </button>
        </section>
      )}

      {/* Inventory summary */}

      <div
        style={{
          marginBottom: "20px",
        }}
      >
        <InventorySummary
          statistics={statistics}
        />
      </div>

      {/* Plan edit form */}

      {editingPlan && canManage && (
        <div
          ref={editFormRef}
          style={{
            marginBottom: "20px",
            scrollMarginTop: "120px",
          }}
        >
          <PlanEditForm
            key={editingPlan.id}
            plan={editingPlan}
            categories={categoryRecords}
            onCancel={closeEditForm}
            onSaved={handlePlanSaved}
          />
        </div>
      )}

      {/* Integrated search and filters */}

      <CatalogFilters
        filters={filters}
        categories={categoryRecords}
        plans={planRecords}
        resultCount={filteredPlans.length}
        onFilterChange={handleFilterChange}
        onClear={clearFilters}
      />

      {/* Catalog inventory table */}

      <CatalogTable
        plans={visiblePlans}
        categories={categoryRecords}
        canManage={canManage}
        editingPlan={editingPlan}
        busyPlanId={busyPlanId}
        refreshRequired={
          refreshRequired || refreshing
        }
        hasActiveFilters={hasActiveFilters}
        onEdit={openEditForm}
        onDeactivate={handleDeactivate}
        onClear={clearFilters}
      />

      {/* Pagination controls */}

      <CatalogPagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalRecords={filteredPlans.length}
        startIndex={startIndex}
        onPageChange={setPage}
      />
    </section>
  );
}