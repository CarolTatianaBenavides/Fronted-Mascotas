# ZooloMascotas Frontend

## Desarrollo local

Inicia cada proceso en una terminal separada:

1. En la carpeta del backend: `npm run dev` (API en `http://localhost:3000`).
2. En esta carpeta: `npm run mock` (JSON Server para las pantallas que siguen usando datos de prueba, puerto `3001`).
3. En esta carpeta: `npm run dev` (Vite; normalmente `http://localhost:5173`).

El login, registro, mascotas y citas usan la API en MongoDB. Las pantallas de administración, recepción y veterinario aún conservan algunos datos simulados en JSON Server.

`VITE_API_URL` en `.env` es la URL base única del backend; los servicios la consumen a través de `src/services/api.js`. Las llamadas van directamente al backend, por lo que CORS debe permitir el origen de Vite (`http://localhost:5173`). La configuración predeterminada del backend ya permite ese origen. `VITE_MOCK_API_URL` se usa únicamente para las pantallas que aún consultan JSON Server.

Copia `.env.example` como `.env` para configurar el frontend local. Para apuntarlo a otro backend, cambia `VITE_API_URL`:

```env
VITE_API_URL=http://localhost:3000/api
```

La recuperación de contraseña envía un enlace de un solo uso, válido durante 15 minutos. Para activar el envío, configura `FRONTEND_URL` y las variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER` y `SMTP_PASSWORD` en el `.env` local del backend. `SMTP_FROM` es opcional; si no se define, se usa `SMTP_USER`. No compartas ni subas las credenciales SMTP.
