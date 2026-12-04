import { apiClient } from "./api.js";

export const pqrsApi = {
  list: (params) => apiClient.get("/pqrs", { params }),

  create: (data) => apiClient.post("/pqrs", data),

  update: (id, data) => apiClient.patch(`/pqrs/${id}`, data),

  downloadClinicalHistory: (id) =>
    apiClient.get(`/pqrs/${id}/historia-clinica.pdf`, { responseType: "blob" }),
};

export const esSolicitudHistoriaClinica = (solicitud) => {
  if (solicitud?.solicitaHistoriaClinica) return true;
  const texto = `${solicitud?.asunto || ""} ${solicitud?.descripcion || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const historiaClinica = /(?:historia|historial)\s+(?:clinica|clinico|medica|medico)/;
  const negacion = /\b(?:no|nunca)\s+(?:necesito|solicito|requiero|quiero|deseo|pido)(?:\s+\w+){0,4}\s+(?:la\s+|una\s+)?(?:historia|historial)\s+(?:clinica|clinico|medica|medico)/;
  return historiaClinica.test(texto) && !negacion.test(texto);
};
