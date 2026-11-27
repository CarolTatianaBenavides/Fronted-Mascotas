import { apiClient } from "./api.js";

export const categoriasApi = {
  list: (params) => apiClient.get("/categorias", { params }),

  getById: (id) => apiClient.get(`/categorias/${id}`),

  create: (data) => apiClient.post("/categorias", data),

  update: (id, data) => apiClient.patch(`/categorias/${id}`, data),

  remove: (id) => apiClient.delete(`/categorias/${id}`),
};
