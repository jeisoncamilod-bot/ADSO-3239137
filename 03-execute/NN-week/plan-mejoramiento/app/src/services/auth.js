const API_BASE = "/api/v1";
const TOKEN_KEY = "plans_archive_token";

// =====================================================
// TOKEN MANAGEMENT
// =====================================================

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function saveToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

// =====================================================
// API ERROR
// =====================================================

export class ApiError extends Error {
  constructor(message, status, code = null) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// =====================================================
// HTTP CLIENT
// =====================================================

export async function apiRequest(path, options = {}) {
  const token = getToken();

  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",

        ...(options.body
          ? { "Content-Type": "application/json" }
          : {}),

        ...(token
          ? { Authorization: `Bearer ${token}` }
          : {}),

        ...options.headers,
      },
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(
      "No fue posible establecer conexión con el servidor.",
      0
    );
  }

  if (response.status === 204) {
    return null;
  }

  const contentType =
    response.headers.get("content-type") || "";

  if (
    !contentType.includes("application/json") &&
    !contentType.includes("+json")
  ) {
    throw new ApiError(
      `Respuesta no válida del servidor. HTTP ${response.status}.`,
      response.status
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new ApiError(
      "No fue posible interpretar la respuesta del servidor.",
      response.status
    );
  }

  if (!response.ok) {
    const validationMessage = result?.errors
      ? Object.values(result.errors).flat().join(" ")
      : "";

    const message =
      validationMessage ||
      result?.error?.message ||
      result?.message ||
      `Error HTTP ${response.status}`;

    throw new ApiError(
      message,
      response.status,
      result?.error?.code || null
    );
  }

  return result;
}

// =====================================================
// PAGINATED COLLECTIONS
// =====================================================

export async function fetchCollection(path, options = {}) {
  const records = [];
  const perPage = 100;

  let page = 1;

  while (true) {
    const separator = path.includes("?") ? "&" : "?";

    const result = await apiRequest(
      `${path}${separator}page=${page}&per_page=${perPage}`,
      options
    );

    if (!Array.isArray(result?.data)) {
      throw new ApiError(
        "El servidor devolvió una colección no válida.",
        200
      );
    }

    records.push(...result.data);

    const total = result.meta?.total;

    if (total === undefined) {
      return records;
    }

    if (records.length >= Number(total)) {
      return records;
    }

    if (result.data.length === 0) {
      throw new ApiError(
        "No fue posible completar la carga de registros.",
        200
      );
    }

    page += 1;
  }
}

// =====================================================
// AUTHENTICATION
// =====================================================

export async function login(email, password) {
  const result = await apiRequest("/auth/login", {
    method: "POST",

    body: JSON.stringify({
      email: email.trim(),
      password,
    }),
  });

  const token = result?.data?.token;
  const user = result?.data?.user;

  if (typeof token !== "string" || !token.trim()) {
    throw new ApiError(
      "El servidor no devolvió un token válido.",
      200
    );
  }

  if (!user || typeof user !== "object" || !user.id) {
    throw new ApiError(
      "El servidor no devolvió un usuario válido.",
      200
    );
  }

  saveToken(token);

  return user;
}

// =====================================================
// CURRENT USER
// =====================================================

export async function getCurrentUser() {
  const result = await apiRequest("/auth/me");

  return result.data;
}

// =====================================================
// LOGOUT
// =====================================================

export async function logout() {
  try {
    await apiRequest("/auth/logout", {
      method: "POST",
    });
  } finally {
    clearToken();
  }
}