import { apiClient } from "./api.js";

export const productosApi = {
  list: (params) => apiClient.get("/productos", { params }),

  getById: (id) => apiClient.get(`/productos/${id}`),

  create: (data) => apiClient.post("/productos", data),

  update: (id, data) => apiClient.patch(`/productos/${id}`, data),

  remove: (id) => apiClient.delete(`/productos/${id}`),
};
