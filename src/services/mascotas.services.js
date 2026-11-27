import { apiClient } from "./api.js";

export const mascotasApi = {
  list: (params) => apiClient.get("/mascotas", { params }),

  getById: (id) => apiClient.get(`/mascotas/${id}`),

  create: (data) => apiClient.post("/mascotas", data),

  update: (id, data) => apiClient.patch(`/mascotas/${id}`, data),

  remove: (id) => apiClient.delete(`/mascotas/${id}`),
};