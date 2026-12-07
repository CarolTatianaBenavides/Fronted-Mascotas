# Pendientes

- Reemplazar desde administración el marcador `PENDIENTE` de tarjeta profesional del perfil veterinario que se creó para una cuenta activa sin perfil; no registrar un número inventado.
- La colección `atenciones_internas` está vacía en la base actual; registrar una atención real desde Recepción si se requiere que aparezca en la sección del veterinario.
- Ejecutar la validación visual en navegador con credenciales reales de recepción y veterinario, incluyendo formularios de escritura, estados de cita, disponibilidad y comprobantes.
- Hacer smoke test de administrador y cliente para confirmar que sus flujos permanecen intactos.
- Verificación ya realizada contra el backend y MongoDB configurados: las lecturas principales de veterinario y recepción respondieron HTTP 200; el acceso a `/api/usuarios` fue rechazado con HTTP 403 para ambos roles. También pasaron el build del frontend y las pruebas existentes del backend.
- `npm run lint` completo sigue mostrando errores previos en `ClienteDashboard.jsx`, `Contacto.jsx` y `Hospitalizacion.jsx`; no se modificaron esos archivos.
