import { apiClient } from "./api.js";

export const pagosApi = {
  list: (params) => apiClient.get("/pagos", { params }),

  getById: (id) => apiClient.get(`/pagos/${id}`),

  create: (data) => apiClient.post("/pagos", data),

  updateState: (id, estado) => apiClient.patch(`/pagos/${id}/estado`, { estado }),
};
