import { apiClient } from "./api.js";

export const citasApi = {
  list: (params) => apiClient.get("/citas", { params }),

  getById: (id) => apiClient.get(`/citas/${id}`),

  create: (data) => apiClient.post("/citas", data),

  update: (id, data) => apiClient.put(`/citas/${id}`, data),

  cancel: (id, motivoCancelacion) =>
    apiClient.patch(`/citas/${id}/cancelar`, { motivoCancelacion }),
};
