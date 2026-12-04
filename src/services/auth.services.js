import { apiClient } from "./api.js";

export const authApi = {
  register: (data) => apiClient.post("/auth/register", data),

  login: (data) => apiClient.post("/auth/login", data),

  requestPasswordReset: (data) => apiClient.post("/auth/forgot-password", data),

  resetPassword: (data) => apiClient.post("/auth/reset-password", data),

  renewToken: () => apiClient.get("/auth/renew-token"),
};

