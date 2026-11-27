import { apiClient } from "./api.js";

export const clientesApi = {
  list: (params) => apiClient.get("/clientes", { params }),

  getById: (id) => apiClient.get(`/clientes/${id}`),

  create: (data) => apiClient.post("/clientes", data),

  update: (id, data) => apiClient.patch(`/clientes/${id}`, data),

  remove: (id) => apiClient.delete(`/clientes/${id}`),
};
