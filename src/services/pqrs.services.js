import { apiClient } from "./api.js";

export const pqrsApi = {
  list: (params) => apiClient.get("/pqrs", { params }),

  create: (data) => apiClient.post("/pqrs", data),

  update: (id, data) => apiClient.patch(`/pqrs/${id}`, data),
};
