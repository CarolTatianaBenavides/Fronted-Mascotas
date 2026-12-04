import { apiClient } from "./api.js";

export const disponibilidadApi = {
  list: (params) => apiClient.get("/disponibilidad", { params }),
};
