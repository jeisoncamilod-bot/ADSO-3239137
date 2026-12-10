import {
  apiRequest,
  fetchCollection,
  ApiError,
} from "./auth";

const ENGINEER_BASE = "/engineer";

const VALID_LOAN_STATUSES = new Set([
  "open",
  "closed",
  "overdue",
]);

// =====================================================
// RESPONSE VALIDATION
// =====================================================

function extractData(result) {
  if (
    !result?.data ||
    typeof result.data !== "object" ||
    Array.isArray(result.data)
  ) {
    throw new ApiError(
      "El servidor devolvió información no válida.",
      200
    );
  }

  return result.data;
}

function validateId(value) {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id < 1) {
    throw new ApiError(
      "El identificador proporcionado no es válido.",
      400
    );
  }

  return id;
}

// =====================================================
// ENGINEER PROFILE
// =====================================================

export async function getEngineerProfile(options = {}) {
  const result = await apiRequest(
    `${ENGINEER_BASE}/profile`,
    options
  );

  return extractData(result);
}

// =====================================================
// ENGINEER DASHBOARD
// =====================================================

export async function getEngineerDashboard(options = {}) {
  const result = await apiRequest(
    `${ENGINEER_BASE}/dashboard`,
    options
  );

  const data = extractData(result);

  if (
    !data.engineer ||
    !data.statistics ||
    !Array.isArray(data.recent_loans) ||
    !Array.isArray(data.pending_loans) ||
    !Array.isArray(data.recent_returns)
  ) {
    throw new ApiError(
      "La información del panel está incompleta.",
      200
    );
  }

  return data;
}

// =====================================================
// PERSONAL LOANS
// =====================================================

export async function getEngineerLoans(
  filters = {},
  options = {}
) {
  const params = new URLSearchParams();

  const status = filters.status;

  if (status && status !== "all") {
    if (!VALID_LOAN_STATUSES.has(status)) {
      throw new ApiError(
        "El estado del préstamo no es válido.",
        400
      );
    }

    params.set("status", status);
  }

  if (
    filters.planId !== undefined &&
    filters.planId !== null &&
    filters.planId !== ""
  ) {
    params.set(
      "plan_id",
      String(validateId(filters.planId))
    );
  }

  const query = params.toString();

  const path = query
    ? `${ENGINEER_BASE}/loans?${query}`
    : `${ENGINEER_BASE}/loans`;

  return fetchCollection(path, options);
}

// =====================================================
// PERSONAL LOAN DETAILS
// =====================================================

export async function getEngineerLoan(
  loanId,
  options = {}
) {
  const id = validateId(loanId);

  const result = await apiRequest(
    `${ENGINEER_BASE}/loans/${id}`,
    options
  );

  return extractData(result);
}

// =====================================================
// PERSONAL RETURN HISTORY
// =====================================================

export async function getEngineerReturns(options = {}) {
  return fetchCollection(
    `${ENGINEER_BASE}/returns`,
    options
  );
}