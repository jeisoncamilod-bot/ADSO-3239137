import { useState } from "react";
import { apiRequest } from "../../services/auth";

// =====================================================
// MODULE CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const EMPTY_FORM = {
  employee_code: "",
  full_name: "",
  email: "",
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

function isActiveEngineer(engineer) {
  return Boolean(engineer.is_active);
}

// =====================================================
// MAIN ENGINEERS COMPONENT
// =====================================================

export default function Engineers({
  engineers = [],
  onRefresh,
  canOperate = false,
}) {
  // Form state

  const [form, setForm] = useState({
    ...EMPTY_FORM,
  });

  const [showForm, setShowForm] = useState(false);
  const [editingEngineer, setEditingEngineer] =
    useState(null);

  // Filter state

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  // Operation state

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canManage =
    canOperate && typeof onRefresh === "function";

  // ===================================================
  // ENGINEER STATISTICS
  // ===================================================

  const totalEngineers = engineers.length;

  const activeEngineers = engineers.filter(
    isActiveEngineer
  ).length;

  const inactiveEngineers =
    totalEngineers - activeEngineers;

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const normalizedSearch = normalizeText(search);

  const filteredEngineers = engineers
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
        searchableText.includes(normalizedSearch);

      const active = isActiveEngineer(engineer);

      const matchesStatus =
        status === "all" ||
        (status === "active" && active) ||
        (status === "inactive" && !active);

      return matchesSearch && matchesStatus;
    })
    .sort((first, second) =>
      String(first.full_name ?? "").localeCompare(
        String(second.full_name ?? ""),
        "es",
        { sensitivity: "base" }
      )
    );

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEngineers.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visibleEngineers = filteredEngineers.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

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
  // FORM MANAGEMENT
  // ===================================================

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function openCreateForm() {
    if (!canManage || busy) {
      return;
    }

    setEditingEngineer(null);
    setForm({ ...EMPTY_FORM });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(engineer) {
    if (!canManage || busy) {
      return;
    }

    setEditingEngineer(engineer);

    setForm({
      employee_code: engineer.employee_code ?? "",
      full_name: engineer.full_name ?? "",
      email: engineer.email ?? "",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    if (busy) {
      return;
    }

    setShowForm(false);
    setEditingEngineer(null);
    setForm({ ...EMPTY_FORM });
    setError("");
  }

  // ===================================================
  // CREATE AND UPDATE ENGINEERS
  // ===================================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (!canManage || busy) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        employee_code: form.employee_code.trim(),
        full_name: form.full_name.trim(),
        email: form.email.trim() || null,
      };

      // Required field validation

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

      // Field length validation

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

      if (payload.email && payload.email.length > 180) {
        throw new Error(
          "El correo no puede superar los 180 caracteres."
        );
      }

      // Determine operation

      const isEditing = Boolean(editingEngineer);

      const endpoint = isEditing
        ? `/engineers/${editingEngineer.id}`
        : "/engineers";

      const method = isEditing ? "PATCH" : "POST";

      // Send request

      await apiRequest(endpoint, {
        method,
        body: JSON.stringify(payload),
      });

      setSuccess(
        isEditing
          ? "Ingeniero actualizado correctamente."
          : "Ingeniero registrado correctamente."
      );

      // Reset form after successful operation

      setForm({ ...EMPTY_FORM });
      setEditingEngineer(null);
      setShowForm(false);

      if (!isEditing) {
        clearFilters();
      }

      // Refresh application data

      try {
        await onRefresh();
      } catch {
        setError(
          "Los cambios fueron guardados, pero no se pudo actualizar el listado. Recarga la información."
        );
      }
    } catch (err) {
      setError(
        err.message ||
          "No fue posible guardar el ingeniero."
      );
    } finally {
      setBusy(false);
    }
  }

  // ===================================================
  // ACTIVATE AND DEACTIVATE ENGINEERS
  // ===================================================

  async function handleToggleStatus(engineer) {
    if (!canManage || busy || showForm) {
      return;
    }

    const nextStatus =
      !isActiveEngineer(engineer);

    const action = nextStatus
      ? "activar"
      : "desactivar";

    const confirmationMessage = nextStatus
      ? `¿Deseas activar al ingeniero ${engineer.full_name}?`
      : `¿Deseas desactivar al ingeniero ${engineer.full_name}? No podrá solicitar nuevos préstamos mientras permanezca inactivo. Su historial se conservará.`;

    const confirmed = window.confirm(
      confirmationMessage
    );

    if (!confirmed) {
      return;
    }

    setBusy(true);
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
          ? "Ingeniero activado correctamente."
          : "Ingeniero desactivado correctamente."
      );

      try {
        await onRefresh();
      } catch {
        setError(
          "El estado fue actualizado, pero no se pudo recargar el listado."
        );
      }
    } catch (err) {
      setError(
        err.message ||
          `No fue posible ${action} al ingeniero.`
      );
    } finally {
      setBusy(false);
    }
  }

  // ===================================================
  // ENGINEERS INTERFACE
  // ===================================================

  return (
    <section className="pa-catalog">

      {/* Module heading */}

      <div className="pa-catalog__heading">
        <div>
          <h2>Gestión de ingenieros</h2>

          <p>
            Administra los ingenieros autorizados
            para solicitar planos de ingeniería.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            className="pa-primary-button"
            onClick={
              showForm
                ? closeForm
                : openCreateForm
            }
            disabled={busy}
          >
            {showForm
              ? "Cerrar formulario"
              : "+ Nuevo ingeniero"}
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

      {/* Engineer statistics */}

      <div className="pa-category-grid">

        <div className="pa-category-tile">
          <span aria-hidden="true">♙</span>

          <div>
            <small>Ingenieros registrados</small>
            <h2>{totalEngineers}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <span aria-hidden="true">✓</span>

          <div>
            <small>Ingenieros activos</small>
            <h2>{activeEngineers}</h2>
          </div>
        </div>

        <div className="pa-category-tile">
          <span aria-hidden="true">−</span>

          <div>
            <small>Ingenieros inactivos</small>
            <h2>{inactiveEngineers}</h2>
          </div>
        </div>

      </div>

      {/* Registration and editing form */}

      {showForm && canManage && (
        <section className="pa-panel pa-create-panel">

          <div className="pa-form-heading">
            <h2>
              {editingEngineer
                ? "Editar ingeniero"
                : "Registrar ingeniero"}
            </h2>

            <p>
              {editingEngineer
                ? "Actualiza la información del ingeniero seleccionado."
                : "Completa los datos para registrar un nuevo ingeniero."}
            </p>
          </div>

          <form
            className="pa-create-form"
            onSubmit={handleSubmit}
          >

            <label>
              Código del empleado

              <input
                name="employee_code"
                type="text"
                placeholder="Ej. ENG-001"
                maxLength={60}
                required
                value={form.employee_code}
                onChange={handleChange}
                disabled={busy}
              />
            </label>

            <label>
              Nombre completo

              <input
                name="full_name"
                type="text"
                placeholder="Nombres y apellidos"
                maxLength={180}
                required
                value={form.full_name}
                onChange={handleChange}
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
                value={form.email}
                onChange={handleChange}
                disabled={busy}
              />

              <small>
                Campo opcional.
              </small>
            </label>

            <div className="pa-form-actions pa-create-full">

              <button
                type="button"
                className="pa-secondary-button"
                onClick={closeForm}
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
                  : editingEngineer
                    ? "Guardar cambios"
                    : "Registrar ingeniero"}
              </button>

            </div>

          </form>

        </section>
      )}

      {/* Search and filters */}

      <div className="pa-catalog__filters">

        <input
          type="search"
          placeholder="Buscar por código, nombre o correo..."
          aria-label="Buscar ingenieros"
          value={search}
          onChange={handleSearch}
        />

        <select
          value={status}
          onChange={handleStatus}
          aria-label="Filtrar ingenieros por estado"
        >
          <option value="all">
            Todos los estados
          </option>

          <option value="active">
            Activos
          </option>

          <option value="inactive">
            Inactivos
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

      {/* Engineers table */}

      <div className="pa-catalog__table-wrap">

        <table className="pa-catalog__table">

          <thead>
            <tr>
              <th>Código</th>
              <th>Nombre completo</th>
              <th>Correo electrónico</th>
              <th>Estado</th>

              {canManage && (
                <th>Acciones</th>
              )}
            </tr>
          </thead>

          <tbody>

            {visibleEngineers.map((engineer) => {
              const active =
                isActiveEngineer(engineer);

              return (
                <tr key={engineer.id}>

                  <td>
                    <strong>
                      {engineer.employee_code || "—"}
                    </strong>
                  </td>

                  <td>
                    {engineer.full_name || "Sin nombre"}
                  </td>

                  <td>
                    {engineer.email || "No registrado"}
                  </td>

                  <td>
                    <span
                      className={
                        active
                          ? "pa-catalog__status is-available"
                          : "pa-catalog__status is-unavailable"
                      }
                    >
                      {active
                        ? "Activo"
                        : "Inactivo"}
                    </span>
                  </td>

                  {canManage && (
                    <td>

                      <div className="pa-form-actions">

                        <button
                          type="button"
                          className="pa-secondary-button"
                          onClick={() =>
                            openEditForm(engineer)
                          }
                          disabled={busy || showForm}
                        >
                          Editar
                        </button>

                        <button
                          type="button"
                          className="pa-secondary-button"
                          onClick={() =>
                            handleToggleStatus(engineer)
                          }
                          disabled={busy || showForm}
                        >
                          {active
                            ? "Desactivar"
                            : "Activar"}
                        </button>

                      </div>

                    </td>
                  )}

                </tr>
              );
            })}

            {visibleEngineers.length === 0 && (
              <tr>
                <td
                  colSpan={canManage ? 5 : 4}
                  className="pa-catalog__empty"
                >
                  {totalEngineers === 0
                    ? "No hay ingenieros registrados."
                    : "No se encontraron ingenieros con los filtros seleccionados."}
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </div>

      {/* Pagination controls */}

      <div className="pa-catalog__heading">

        <p>
          {filteredEngineers.length > 0
            ? `Mostrando ${startIndex + 1}–${Math.min(
                startIndex + PAGE_SIZE,
                filteredEngineers.length
              )} de ${filteredEngineers.length} ingenieros`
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