import { apiClient } from "./api.js";

export const usuariosApi = {
  list: (params) => apiClient.get("/usuarios", { params }),

  getById: (id) => apiClient.get(`/usuarios/${id}`),

  create: (data) => apiClient.post("/usuarios", data),

  update: (id, data) => apiClient.patch(`/usuarios/${id}`, data),

  remove: (id) => apiClient.delete(`/usuarios/${id}`),
};
