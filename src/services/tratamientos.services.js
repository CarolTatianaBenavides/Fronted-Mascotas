import { apiClient } from "./api.js";

export const tratamientosApi = {
  list: (params) => apiClient.get("/tratamientos", { params }),

  updateState: (id, estado) => apiClient.patch(`/tratamientos/${id}`, { estado }),
};
