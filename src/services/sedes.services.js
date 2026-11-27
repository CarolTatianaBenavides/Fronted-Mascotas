import { apiClient } from "./api.js";

export const sedesApi = {
  list: (params) => apiClient.get("/sedes", { params }),

  getById: (id) => apiClient.get(`/sedes/${id}`),

  create: (data) => apiClient.post("/sedes", data),

  update: (id, data) => apiClient.patch(`/sedes/${id}`, data),

  remove: (id) => apiClient.delete(`/sedes/${id}`),
};
