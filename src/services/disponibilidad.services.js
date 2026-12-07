import { apiClient } from "./api.js";

export const disponibilidadApi = {
  list: (params) => apiClient.get("/disponibilidad", { params }),

  getConfiguration: () => apiClient.get("/disponibilidad/configuracion"),

  updateConfiguration: (data) => apiClient.put("/disponibilidad/configuracion", data),
};
