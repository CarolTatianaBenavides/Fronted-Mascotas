import { apiClient } from "./api.js";

export const atencionesInternasApi = {
  list: (params) => apiClient.get("/atenciones-internas", { params }),

  create: (data) => apiClient.post("/atenciones-internas", data),

  updateState: (id, estado) =>
    apiClient.patch(`/atenciones-internas/${id}/estado`, { estado }),
};
