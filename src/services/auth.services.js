import { apiClient } from "./api.js";

export const authApi = {
  register: (data) => apiClient.post("/auth/register", data),

  login: (data) => apiClient.post("/auth/login", data),

  renewToken: () => apiClient.get("/auth/renew-token"),
};

