import { apiClient } from "./api.js";

export const serviciosApi = {
  list: (params) => apiClient.get("/servicios", { params }),

  getById: (id) => apiClient.get(`/servicios/${id}`),

  create: (data) => apiClient.post("/servicios", data),

  update: (id, data) => apiClient.patch(`/servicios/${id}`, data),

  remove: (id) => apiClient.delete(`/servicios/${id}`),
};
