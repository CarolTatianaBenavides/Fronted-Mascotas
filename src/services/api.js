import axios from "axios";



const configuredApiUrl = import.meta.env.VITE_API_URL;
if (!configuredApiUrl) {
  throw new Error("VITE_API_URL debe estar configurada en el archivo .env del frontend.");
}

const normalizedApiUrl = configuredApiUrl.replace(/\/+$/, "");
export const API_BASE_URL = normalizedApiUrl
  .replace(/\/api$/, "")
  .replace(/\/$/, "");
const apiBaseUrl = normalizedApiUrl.endsWith("/api")
  ? normalizedApiUrl
  : `${normalizedApiUrl}/api`;
export const MOCK_API_URL = import.meta.env.VITE_MOCK_API_URL;

export const TOKEN_STORAGE_KEY = "token";

const TOKEN_RENEWAL_MARGIN_MS = 60 * 1000;
let tokenRenewalTimer;
let tokenRenewalRequest;
let authSessionVersion = 0;

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  config._authSessionVersion = authSessionVersion;
  config._authToken = token;
  if (token) {
    config.headers.set("X-Token", token);
  }
  return config;
});

const getTokenExpiration = (token) => {
  try {
    const payloadSegment = token.split(".")[1];
    if (!payloadSegment) return null;

    const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const paddedBase64 = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(window.atob(paddedBase64));
    const expiration = Number(payload.exp) * 1000;

    return Number.isFinite(expiration) ? expiration : null;
  } catch {
    return null;
  }
};

const stopTokenRenewal = () => {
  if (tokenRenewalTimer) {
    window.clearTimeout(tokenRenewalTimer);
    tokenRenewalTimer = undefined;
  }
};

export const clearAuthSession = () => {
  authSessionVersion += 1;
  stopTokenRenewal();
  tokenRenewalRequest = undefined;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem("usuario");
};

const closeExpiredSession = (
  expectedVersion = authSessionVersion,
  expectedToken = localStorage.getItem(TOKEN_STORAGE_KEY)
) => {
  if (
    expectedVersion !== authSessionVersion ||
    localStorage.getItem(TOKEN_STORAGE_KEY) !== expectedToken
  ) {
    return;
  }

  clearAuthSession();
  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
};

const renewAccessToken = () => {
  if (!tokenRenewalRequest) {
    const currentToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!currentToken) {
      return Promise.reject(new Error("No hay una sesión activa para renovar."));
    }

    const requestSessionVersion = authSessionVersion;
    const currentExpiration = getTokenExpiration(currentToken);
    const request = axios
      .get(`${apiBaseUrl}/auth/renew-token`, {
        timeout: 30000,
        headers: { "X-Token": currentToken }
      })
      .then(({ data }) => {
        const renewedToken = data?.token;
        const renewedExpiration = getTokenExpiration(renewedToken);
        if (
          requestSessionVersion !== authSessionVersion ||
          localStorage.getItem(TOKEN_STORAGE_KEY) !== currentToken ||
          !renewedToken ||
          !renewedExpiration ||
          (currentExpiration && renewedExpiration <= currentExpiration)
        ) {
          throw new Error("El servidor no devolvió un token renovado válido.");
        }

        localStorage.setItem(TOKEN_STORAGE_KEY, renewedToken);
        startTokenRenewal(renewedToken);
        return renewedToken;
      });
    const trackedRequest = request.finally(() => {
      if (tokenRenewalRequest === trackedRequest) {
        tokenRenewalRequest = undefined;
      }
    });
    tokenRenewalRequest = trackedRequest;
  }

  return tokenRenewalRequest;
};

export const startTokenRenewal = (
  token = localStorage.getItem(TOKEN_STORAGE_KEY)
) => {
  stopTokenRenewal();
  if (!token) return;

  const expiration = getTokenExpiration(token);
  if (!expiration) {
    closeExpiredSession();
    return;
  }

  const sessionVersion = authSessionVersion;
  const delay = Math.min(
    Math.max(expiration - Date.now() - TOKEN_RENEWAL_MARGIN_MS, 0),
    2147483647
  );
  tokenRenewalTimer = window.setTimeout(async () => {
    if (
      sessionVersion !== authSessionVersion ||
      localStorage.getItem(TOKEN_STORAGE_KEY) !== token
    ) {
      stopTokenRenewal();
      return;
    }

    try {
      await renewAccessToken();
    } catch {
      console.warn("No fue posible renovar la sesión. Se cerrará la sesión actual.");
      closeExpiredSession(sessionVersion, token);
    }
  }, delay);
};

const isAuthenticationEndpoint = (url = "") =>
  /^\/?auth\/(login|register|forgot-password|reset-password|renew-token)(?:$|[?#])/.test(url);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (
      error.response?.status === 401 &&
      request &&
      token &&
      !isAuthenticationEndpoint(request.url)
    ) {
      if (request._authSessionVersion !== authSessionVersion) {
        return Promise.reject(error);
      }

      if (request._authToken && request._authToken !== token) {
        if (typeof request.headers?.set === "function") {
          request.headers.set("X-Token", token);
        } else {
          request.headers = { ...request.headers, "X-Token": token };
        }
        request._authToken = token;
        request._authRetry = true;
        return apiClient(request);
      }

      if (request._authRetry) {
        closeExpiredSession(request._authSessionVersion, token);
        return Promise.reject(error);
      }

      request._authRetry = true;
      try {
        const renewedToken = await renewAccessToken();
        if (typeof request.headers?.set === "function") {
          request.headers.set("X-Token", renewedToken);
        } else {
          request.headers = { ...request.headers, "X-Token": renewedToken };
        }
        request._authToken = renewedToken;
        return apiClient(request);
      } catch (renewalError) {
        console.warn("No fue posible renovar la sesión. Se cerrará la sesión actual.");
        closeExpiredSession(request._authSessionVersion, token);
        return Promise.reject(renewalError);
      }
    }

    const data = error.response?.data;
    const details = data?.errors && Object.values(data.errors)
      .filter((value) => typeof value === "string")
      .join("; ");
    const fieldDetails = data && typeof data === "object" && !Array.isArray(data)
      ? Object.entries(data)
          .filter(([field, value]) =>
            !["message", "msg", "errors", "ok", "code"].includes(field) &&
            typeof value === "string"
          )
          .map(([field, value]) => `${field}: ${value}`)
          .join("; ")
      : "";
    const message = data?.message || data?.msg || details || fieldDetails;
    if (message) error.message = message;
    return Promise.reject(error);
  }
);

export function getImageUrl(path) {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}




const mock = { baseURL: MOCK_API_URL };

// Cambia estos nombres según los datos de tu db.json
export const CLIENTE_ACTUAL = "Juan Pérez";
export const VETERINARIO = "Dr. Alejandro";

const get = async (tabla, filtros = "") =>
  (await apiClient.get(`/${tabla}${filtros}`, mock)).data;

const post = async (tabla, datos) =>
  (await apiClient.post(`/${tabla}`, datos, mock)).data;

const patch = async (tabla, id, datos) =>
  (await apiClient.patch(`/${tabla}/${id}`, datos, mock)).data;

const remove = async (tabla, id) => {
  await apiClient.delete(`/${tabla}/${id}`, mock);
  return true;
};

export const api = { get, post, patch, delete: remove };

export const notificar = (destinatario, mensaje, tipo = "info") =>
  post("notificaciones", {
    id: Date.now(),
    destinatario,
    mensaje,
    tipo,
    fecha: new Date().toISOString(),
    leida: false,
  });

export const obtenerDatos = get;
export const crearRegistro = post;
export const actualizarRegistro = patch;
export const eliminarRegistro = remove;