import axios from "axios";



const configuredApiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";
export const API_BASE_URL = configuredApiUrl
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

export const TOKEN_STORAGE_KEY = "token";

export const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.set("X-Token", token);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error.response?.data;
    const details = data?.errors && Object.values(data.errors).join("; ");
    const message = data?.message || data?.msg || details;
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




const mock = { baseURL: "http://localhost:3001" };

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