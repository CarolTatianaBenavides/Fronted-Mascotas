# Decisiones de integración

- Los pagos se almacenan en una colección propia y deben asociarse exactamente a una cita, consulta clínica o atención interna. El comprobante usa un consecutivo identificable y los datos del pago.
- Los pagos pueden registrarse como pendientes o pagados; los pendientes solo avanzan a pagados y no se revierten.
- Las atenciones sin cita se almacenan separadas de las consultas clínicas para preservar el requisito de cita que ya tiene la historia clínica del veterinario. Recepción consulta todas; cada veterinario solo ve y modifica las que tiene asignadas.
- Se conservan `PROGRAMADA` y `CONFIRMADA` para no romper flujos existentes. Las nuevas transiciones operativas son `LLEGO`, `EN_ATENCION`, `ATENDIDA`, `NO_ASISTIO` y `CANCELADA`, validadas por el backend.
- La disponibilidad semanal del veterinario se guarda en su perfil; para perfiles aún no configurados se mantienen los horarios actuales de 08:00 a 18:00 todos los días. Las citas toman duración del servicio y usan 30 minutos como respaldo.
- Las consultas internas y los pagos son accesibles a recepción; las atenciones internas también son accesibles al veterinario asignado. La configuración de disponibilidad solo la puede leer y editar el veterinario autenticado.
- El veterinario consulta las mascotas, citas, consultas, tratamientos y atenciones vinculados a su perfil; no usa listados generales de clientes ni perfiles de otros empleados.
- Si una cuenta activa con rol `VETERINARIO` no tiene documento `Empleado`, el backend crea el perfil mínimo asociado al primer acceso veterinario, con la tarjeta profesional marcada explícitamente como `PENDIENTE`; un administrador debe reemplazar ese marcador por el dato real.
- Se conservaron activos un solo usuario y un solo perfil de veterinario; los perfiles veterinarios duplicados se desactivaron sin borrarlos. Las 14 citas, 6 consultas y 6 tratamientos se asignaron al perfil veterinario único para que la agenda y el historial coincidan.
- Recepción distingue veterinarios con nombres repetidos mediante su correo en los selectores. Ese correo no se incluye en la lista que recibe el panel de cliente.
- En la base actual se conserva una cuenta activa por cada rol de personal: administrador, recepcionista y veterinario. Las cuentas de clientes no se modifican.
