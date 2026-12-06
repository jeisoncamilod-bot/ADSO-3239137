import { useState } from "react";

import { apiRequest } from "../../services/auth";


// =====================================================
// CATALOG CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;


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

function getCategoryName(plan, categories) {
  if (plan.category?.name) {
    return plan.category.name;
  }

  const category = categories.find(
    (item) =>
      String(item.id) === String(plan.category_id)
  );

  return category?.name || "Sin categoría";
}

function getAvailableUnits(plan) {
  return Number(
    plan.available_units ??
    plan.available_quantity ??
    0
  );
}

function getTotalUnits(plan) {
  return Number(plan.total_units ?? 0);
}

function getBorrowedUnits(plan) {
  return Math.max(
    0,
    getTotalUnits(plan) - getAvailableUnits(plan)
  );
}

function getPlanStatus(plan) {
  if (plan.is_active === false) {
    return {
      label: "Inactivo",
      className: "is-unavailable",
    };
  }

  if (getAvailableUnits(plan) > 0) {
    return {
      label: "Disponible",
      className: "is-available",
    };
  }

  return {
    label: "Sin disponibilidad",
    className: "is-unavailable",
  };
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
    title: plan.title ?? plan.name ?? "",
    description: plan.description ?? "",
    category_id: String(plan.category_id ?? ""),
    total_units: getTotalUnits(plan),
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const borrowedUnits = getBorrowedUnits(plan);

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

      if (!payload.code || !payload.title) {
        throw new Error(
          "El código y el nombre son obligatorios."
        );
      }

      if (
        !Number.isInteger(payload.category_id) ||
        payload.category_id <= 0
      ) {
        throw new Error(
          "Selecciona una categoría válida."
        );
      }

      if (
        form.total_units === "" ||
        !Number.isInteger(payload.total_units) ||
        payload.total_units < 0
      ) {
        throw new Error(
          "La cantidad de unidades no es válida."
        );
      }

      if (payload.total_units < borrowedUnits) {
        throw new Error(
          `No puedes registrar menos de ${borrowedUnits} unidades porque existen préstamos activos.`
        );
      }

      await apiRequest(`/plans/${plan.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      await onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="pa-panel pa-create-panel">
      <div className="pa-form-heading">
        <h2>Editar plano</h2>

        <p>
          Actualiza la información del plano {plan.code}.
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

          <small>
            Unidades actualmente prestadas: {borrowedUnits}
          </small>
        </label>

        <label className="pa-create-full">
          Descripción

          <textarea
            name="description"
            rows={4}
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
            disabled={saving}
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
// MAIN CATALOG COMPONENT
// =====================================================

export default function PlanCatalog({
  plans = [],
  categories = [],
  canManagePlans = false,
  onRefresh,
}) {
  // Filter state

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [page, setPage] = useState(1);


  // Management state

  const [editingPlan, setEditingPlan] = useState(null);
  const [busyPlanId, setBusyPlanId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canManage =
    canManagePlans &&
    typeof onRefresh === "function";


  // ===================================================
  // FILTERED COLLECTION
  // ===================================================

  const normalizedSearch = normalizeText(search);

  const filteredPlans = plans.filter((plan) => {
    const searchableText = normalizeText(
      [
        plan.code,
        plan.name,
        plan.title,
        plan.description,
        getCategoryName(plan, categories),
      ]
        .filter(Boolean)
        .join(" ")
    );

    const matchesSearch =
      searchableText.includes(normalizedSearch);

    const matchesCategory =
      category === "all" ||
      String(plan.category_id) === category;

    const units = getAvailableUnits(plan);

    const active = plan.is_active !== false;

    const matchesAvailability =
      availability === "all" ||
      (
        availability === "available" &&
        active &&
        units > 0
      ) ||
      (
        availability === "unavailable" &&
        active &&
        units <= 0
      ) ||
      (
        availability === "inactive" &&
        !active
      );

    return (
      matchesSearch &&
      matchesCategory &&
      matchesAvailability
    );
  });


  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPlans.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visiblePlans = filteredPlans.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );


  // ===================================================
  // INVENTORY STATISTICS
  // ===================================================

  const totalUnits = filteredPlans.reduce(
    (total, plan) =>
      total + getTotalUnits(plan),
    0
  );

  const availableUnits = filteredPlans.reduce(
    (total, plan) =>
      total +
      (
        plan.is_active !== false
          ? getAvailableUnits(plan)
          : 0
      ),
    0
  );

  const borrowedUnits = filteredPlans.reduce(
    (total, plan) =>
      total + getBorrowedUnits(plan),
    0
  );


  // ===================================================
  // FILTER MANAGEMENT
  // ===================================================

  function handleSearch(event) {
    setSearch(event.target.value);
    setPage(1);
  }

  function handleCategory(event) {
    setCategory(event.target.value);
    setPage(1);
  }

  function handleAvailability(event) {
    setAvailability(event.target.value);
    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setCategory("all");
    setAvailability("all");
    setPage(1);
  }


  // ===================================================
  // EDIT MANAGEMENT
  // ===================================================

  function openEditForm(plan) {
    if (!canManage) {
      return;
    }

    setError("");
    setSuccess("");
    setEditingPlan(plan);
  }

  async function handlePlanSaved() {
    const code = editingPlan?.code;

    setEditingPlan(null);

    setSuccess(
      `El plano ${code} se actualizó correctamente.`
    );

    try {
      await onRefresh();
    } catch {
      setError(
        "El plano fue actualizado, pero no se pudo recargar el inventario."
      );
    }
  }


  // ===================================================
  // PLAN DEACTIVATION
  // ===================================================

  async function handleDeactivate(plan) {
    if (!canManage || busyPlanId !== null) {
      return;
    }

    const confirmed = window.confirm(
      `¿Deseas desactivar el plano ${plan.code}? ` +
      "No estará disponible para nuevos préstamos. " +
      "Los registros históricos se conservarán."
    );

    if (!confirmed) {
      return;
    }

    setBusyPlanId(plan.id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(`/plans/${plan.id}`, {
        method: "DELETE",
      });

      setSuccess(
        `El plano ${plan.code} fue desactivado correctamente.`
      );

      try {
        await onRefresh();
      } catch {
        setError(
          "El plano fue desactivado, pero no se pudo recargar el inventario."
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyPlanId(null);
    }
  }


  // ===================================================
  // CATALOG INTERFACE
  // ===================================================

  return (
    <section className="pa-catalog">

      {/* Catalog heading */}

      <div className="pa-catalog__heading">
        <div>
          <h2>Catálogo de planos</h2>

          <p>
            Consulta y controla el inventario documental.
          </p>
        </div>

        <span>
          {filteredPlans.length} resultados
        </span>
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


      {/* Inventory summary */}

      <div className="pa-category-grid">
        <div className="pa-category-tile">
          <div>
            <small>Unidades totales</small>
            <h2>{totalUnits}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <div>
            <small>Disponibles</small>
            <h2>{availableUnits}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <div>
            <small>Prestadas</small>
            <h2>{borrowedUnits}</h2>
          </div>
        </div>
      </div>


      {/* Edit form */}

      {editingPlan && canManage && (
        <PlanEditForm
          key={editingPlan.id}
          plan={editingPlan}
          categories={categories}
          onCancel={() => setEditingPlan(null)}
          onSaved={handlePlanSaved}
        />
      )}


      {/* Search and filters */}

      <div className="pa-catalog__filters">
        <input
          type="search"
          value={search}
          onChange={handleSearch}
          placeholder="Buscar código, plano o categoría..."
          aria-label="Buscar planos"
        />

        <select
          value={category}
          onChange={handleCategory}
          aria-label="Filtrar por categoría"
        >
          <option value="all">
            Todas las categorías
          </option>

          {categories.map((item) => (
            <option
              key={item.id}
              value={String(item.id)}
            >
              {item.name}
            </option>
          ))}
        </select>

        <select
          value={availability}
          onChange={handleAvailability}
          aria-label="Filtrar por disponibilidad"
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

          {plans.some(
            (plan) => plan.is_active === false
          ) && (
            <option value="inactive">
              Inactivos
            </option>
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


      {/* Inventory table */}

      <div className="pa-catalog__table-wrap">
        <table className="pa-catalog__table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Plano</th>
              <th>Categoría</th>
              <th>Total</th>
              <th>Disponibles</th>
              <th>Prestadas</th>
              <th>Estado</th>

              {canManage && (
                <th>Acciones</th>
              )}
            </tr>
          </thead>

          <tbody>
            {visiblePlans.map((plan) => {
              const status = getPlanStatus(plan);

              return (
                <tr key={plan.id}>
                  <td>
                    <strong>
                      {plan.code || "—"}
                    </strong>
                  </td>

                  <td>
                    {plan.title ||
                      plan.name ||
                      "Sin nombre"}
                  </td>

                  <td>
                    {getCategoryName(
                      plan,
                      categories
                    )}
                  </td>

                  <td>
                    {getTotalUnits(plan)}
                  </td>

                  <td>
                    {getAvailableUnits(plan)}
                  </td>

                  <td>
                    {getBorrowedUnits(plan)}
                  </td>

                  <td>
                    <span
                      className={
                        `pa-catalog__status ${status.className}`
                      }
                    >
                      {status.label}
                    </span>
                  </td>

                  {canManage && (
                    <td>
                      <div className="pa-form-actions">
                        <button
                          type="button"
                          className="pa-secondary-button"
                          onClick={() =>
                            openEditForm(plan)
                          }
                          disabled={
                            busyPlanId !== null
                          }
                        >
                          Editar
                        </button>

                        {plan.is_active !== false && (
                          <button
                            type="button"
                            className="pa-secondary-button"
                            onClick={() =>
                              handleDeactivate(plan)
                            }
                            disabled={
                              busyPlanId !== null ||
                              editingPlan !== null
                            }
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

            {visiblePlans.length === 0 && (
              <tr>
                <td
                  colSpan={canManage ? 8 : 7}
                  className="pa-catalog__empty"
                >
                  No se encontraron planos con los
                  filtros seleccionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>


      {/* Pagination controls */}

      <div className="pa-catalog__heading">
        <p>
          {filteredPlans.length > 0
            ? `Mostrando ${startIndex + 1}–${Math.min(
                startIndex + PAGE_SIZE,
                filteredPlans.length
              )} de ${filteredPlans.length} planos`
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