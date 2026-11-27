import { apiClient } from "./api.js";

export const empleadosApi = {
  list: (params) => apiClient.get("/empleados", { params }),

  listActiveVeterinarians: () =>
    apiClient.get("/empleados/veterinarios/activos"),

  getById: (id) => apiClient.get(`/empleados/${id}`),

  create: (data) => apiClient.post("/empleados", data),

  update: (id, data) => apiClient.patch(`/empleados/${id}`, data),

  remove: (id) => apiClient.delete(`/empleados/${id}`),
};
