import { apiClient } from "./api.js";

export const consultasApi = {
  list: (params) => apiClient.get("/consultas", { params }),

  getById: (id) => apiClient.get(`/consultas/${id}`),

  create: (data) => apiClient.post("/consultas", data),
};
