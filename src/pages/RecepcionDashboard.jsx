import { useState, useMemo, useEffect, useCallback } from 'react';
import { Row, Col, Card, Table, Button, Badge, Form, Modal } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { clearAuthSession } from '../services/api.js';
import { citasApi } from '../services/citas.services.js';
import { mascotasApi } from '../services/mascotas.services.js';
import { esSolicitudHistoriaClinica, pqrsApi } from '../services/pqrs.services.js';
import { listarTodasLasPaginas } from '../services/paginacion.services.js';
import { pagosApi } from '../services/pagos.services.js';
import { atencionesInternasApi } from '../services/atencionesInternas.services.js';
import { clientesApi } from '../services/clientes.services.js';
import { empleadosApi } from '../services/empleados.services.js';
import { sedesApi } from '../services/sedes.services.js';
import { serviciosApi } from '../services/servicios.services.js';
import { disponibilidadApi } from '../services/disponibilidad.services.js';

const ESTADOS_CITA = {
  PROGRAMADA: 'Pendiente',
  CONFIRMADA: 'Confirmada',
  LLEGO: 'Llegó',
  EN_ATENCION: 'En atención',
  CANCELADA: 'Cancelada',
  ATENDIDA: 'Atendida',
  NO_ASISTIO: 'No asistió'
};

const mapearCita = (cita) => {
  const mascota = cita.mascota && typeof cita.mascota === 'object' ? cita.mascota : {};
  const cliente = cita.cliente && typeof cita.cliente === 'object' ? cita.cliente : {};
  const usuarioCliente = cliente.usuario && typeof cliente.usuario === 'object'
    ? cliente.usuario
    : {};
  const empleado = cita.empleado && typeof cita.empleado === 'object' ? cita.empleado : {};
  const usuarioEmpleado = empleado.usuario && typeof empleado.usuario === 'object'
    ? empleado.usuario
    : {};
  const fechaInicio = new Date(cita.fechaInicio);
  const nombreDueno = [usuarioCliente.nombres, usuarioCliente.apellidos]
    .filter(Boolean)
    .join(' ')
    .trim();
  const nombreVeterinario = [usuarioEmpleado.nombres, usuarioEmpleado.apellidos]
    .filter(Boolean)
    .join(' ')
    .trim();

  return {
    id: String(cita._id || cita.id || ''),
    mascotaId: String(mascota._id || cita.mascota || ''),
    paciente: mascota.nombre || 'Desconocido',
    especie: mascota.especie || '',
    dueno: nombreDueno || 'Desconocido',
    fecha: Number.isNaN(fechaInicio.getTime())
      ? ''
      : `${fechaInicio.getFullYear()}-${String(fechaInicio.getMonth() + 1).padStart(2, '0')}-${String(fechaInicio.getDate()).padStart(2, '0')}`,
    hora: Number.isNaN(fechaInicio.getTime())
      ? ''
      : `${String(fechaInicio.getHours()).padStart(2, '0')}:${String(fechaInicio.getMinutes()).padStart(2, '0')}`,
    motivo: cita.servicio?.nombre || cita.observaciones || 'Consulta general',
    veterinario: nombreVeterinario || 'Veterinario',
    sedeNombre: cita.sede?.nombre || 'Sede',
    estado: ESTADOS_CITA[cita.estado] || cita.estado || 'Pendiente'
  };
};

const puedeMarcarInasistencia = (cita) => {
  const inicio = new Date(`${cita.fecha}T${cita.hora}:00`);
  return !Number.isNaN(inicio.getTime()) && inicio.getTime() <= Date.now();
};

const mapearMascotaRecepcion = (mascota) => {
  const usuario = mascota.cliente?.usuario;
  return {
    ...mascota,
    id: String(mascota._id || mascota.id || ''),
    tutor: [usuario?.nombres, usuario?.apellidos].filter(Boolean).join(' ').trim() || 'Sin dueño registrado',
    telefono: usuario?.telefono || 'Sin teléfono'
  };
};

const mapearPagoRecepcion = (pago) => {
  const entidad = pago.cita || pago.consulta || pago.atencionInterna || {};
  const mascota = entidad.mascota || {};
  const persona = entidad.cliente?.usuario || {};
  return {
    ...pago,
    id: String(pago._id || pago.id || ''),
    paciente: mascota.nombre || 'Atención',
    dueno: [persona.nombres, persona.apellidos].filter(Boolean).join(' ').trim() || 'Sin dueño',
    monto: Number(pago.monto || 0),
    fecha: new Date(pago.fecha).toLocaleDateString('es-CO'),
    estado: pago.estado === 'PAGADO' ? 'Pagado' : 'Pendiente'
  };
};

const mapearAtencionRecepcion = (atencion) => ({
  ...atencion,
  id: String(atencion._id || atencion.id || ''),
  mascotaId: String(atencion.mascota?._id || atencion.mascota || ''),
  paciente: atencion.mascota?.nombre || 'Mascota',
  dueno: [atencion.cliente?.usuario?.nombres, atencion.cliente?.usuario?.apellidos]
    .filter(Boolean).join(' ').trim() || 'Sin dueño',
  veterinarioNombre: [atencion.veterinario?.usuario?.nombres, atencion.veterinario?.usuario?.apellidos]
    .filter(Boolean).join(' ').trim() || 'Veterinario',
  estadoEtiqueta: {
    PENDIENTE: 'Pendiente',
    EN_ATENCION: 'En atención',
    ATENDIDA: 'Atendida',
    CANCELADA: 'Cancelada'
  }[atencion.estado] || atencion.estado
});

const leerUsuarioActual = () => {
  try {
    return JSON.parse(localStorage.getItem('usuario') || 'null');
  } catch {
    return null;
  }
};

const EstadoRecurso = ({ cargando, error, reintentar }) => (
  <>
    {cargando && (
      <div className="d-flex align-items-center gap-2 text-muted py-2">
        <span className="spinner-border spinner-border-sm" role="status" />
        Cargando información...
      </div>
    )}
    {error && (
      <div className="alert alert-danger d-flex justify-content-between align-items-center gap-2 py-2">
        <span>{error}</span>
        <button type="button" className="btn btn-sm btn-outline-danger" onClick={reintentar}>
          Reintentar
        </button>
      </div>
    )}
  </>
);

const mapearPqrsRecepcion = (solicitud) => {
  const fecha = new Date(solicitud.fecha);
  return {
    ...solicitud,
    id: String(solicitud._id || solicitud.id || ''),
    fecha: Number.isNaN(fecha.getTime())
      ? '—'
      : `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`,
  };
};

const obtenerTodasLasCitas = async () => {
  const primeraRespuesta = await citasApi.list({ pagina: 1, limite: 100 });
  const primeraPagina = primeraRespuesta.data?.data;
  if (!Array.isArray(primeraPagina?.citas)) {
    throw new Error('El backend devolvió un formato de citas inesperado.');
  }

  const totalPaginas = Number(primeraPagina.totalPaginas);
  const paginasRestantes = Number.isInteger(totalPaginas) && totalPaginas > 1
    ? Array.from({ length: totalPaginas - 1 }, (_, indice) => indice + 2)
    : [];
  const respuestasRestantes = await Promise.all(
    paginasRestantes.map((pagina) => citasApi.list({ pagina, limite: 100 }))
  );
  const citasRestantes = respuestasRestantes.flatMap((respuesta) => {
    const citasPagina = respuesta.data?.data?.citas;
    if (!Array.isArray(citasPagina)) {
      throw new Error('El backend devolvió un formato de citas inesperado.');
    }
    return citasPagina;
  });

  return [...primeraPagina.citas, ...citasRestantes].map(mapearCita);
};

/* ===================== NOTIFICACIONES TOAST ===================== */
const Toast = Swal.mixin({
  toast: true, position: "top-end", showConfirmButton: false, timer: 3000, timerProgressBar: true,
  didOpen: (toast) => { toast.addEventListener("mouseenter", Swal.stopTimer); toast.addEventListener("mouseleave", Swal.resumeTimer); }
});
const mostrarNotificacion = (icon, texto) => Toast.fire({ icon, title: texto });

/* ===================== CSS ===================== */
const CSS = `
.od-layout { display: flex; min-height: 100vh; background: #f0f4f8; font-family: 'Poppins', system-ui, -apple-system, sans-serif; }
.od-sidebar { width: 260px; flex-shrink: 0; background: #ffffff; border-right: 1px solid #e2e8f0; padding: 20px 16px; display: flex; flex-direction: column; }
.od-logo { width: 110px; margin: 0 auto 24px auto; display: block; border-radius: 8px; }
.od-nav { display: flex; flex-direction: column; gap: 8px; }
.od-nav-item { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff; color: #64748b; font-weight: 600; font-size: 0.9rem; text-decoration: none; text-align: left; transition: all .2s ease; cursor: pointer; }
.od-nav-item:hover { background: #f8fafc; border-color: #cbd5e1; }
.od-nav-item.active { background: #e0f2fe; color: #0369a1; border-color: #7dd3fc; box-shadow: 0 2px 4px rgba(14, 165, 233, 0.1); }
.od-logout { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 14px; margin-top: 12px; border: 1px solid #fee2e2; border-radius: 12px; background: #ffffff; color: #ef4444; font-weight: 700; font-size: 0.9rem; text-align: left; transition: all .2s ease; cursor: pointer; }
.od-logout:hover { background: #fef2f2; border-color: #fca5a5; }
.od-calendar { padding: 16px; background: #ffffff; border-radius: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); border: 1px solid #f1f5f9; }
.od-cal-title { color: #0369a1; font-size: 0.85rem; font-weight: 700; display: flex; align-items: center; gap: 6px; }
.od-cal-nav { border: 0; background: transparent; font-weight: bold; color: #0369a1; cursor: pointer; font-size: 1.1rem; padding: 0 8px; }
.od-cal-nav:hover { background: #f1f5f9; border-radius: 50%; }
.od-cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center; font-size: 0.75rem; margin-top: 12px; }
.od-cal-head { font-weight: 700; color: #94a3b8; }
.od-cal-day { padding: 4px 0; border-radius: 50%; position: relative; color: #475569; transition: all 0.2s; }
.od-cal-day.today { background: #0ea5e9; color: #fff; font-weight: 700; }
.od-cal-day.has-appointments::after { content: ""; position: absolute; width: 4px; height: 4px; border-radius: 50%; background: #0ea5e9; bottom: 1px; left: calc(50% - 2px); }
.od-cal-day.today.has-appointments::after { background: #ffffff; }
.od-main { flex: 1; padding: 24px 32px; min-width: 0; overflow-y: auto; max-height: 100vh; }
.od-header-title { font-size: 1.5rem; font-weight: 800; color: #0f2b5c; margin: 0; }
.od-header-sub { color: #64748b; font-size: 0.85rem; }
.od-user-card { display: flex; align-items: center; gap: 12px; background: #ffffff; padding: 8px 16px; border-radius: 30px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); border: 1px solid #f1f5f9; }
.od-avatar { width: 40px; height: 40px; border-radius: 50%; background: #0ea5e9; color: #fff; font-weight: 700; font-size: 1rem; display: flex; align-items: center; justify-content: center; }
.od-bell { position: relative; width: 40px; height: 40px; border: 1px solid #f1f5f9; border-radius: 50%; background: #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.04); cursor: pointer; font-size: 1.1rem; }
.od-bell-badge { position: absolute; top: -2px; right: -2px; background: #ef4444; color: #fff; font-size: 0.65rem; font-weight: 700; border-radius: 50%; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; }
.od-banner { position: relative; overflow: hidden; min-height: 160px; display: flex; align-items: center; border-radius: 16px; padding: 25px 30px; margin-bottom: 24px; background: linear-gradient(90deg, #c3dafe 0%, #dbeafe 60%, #eff6ff 100%); }
.od-banner-content { position: relative; z-index: 2; max-width: 65%; }
.od-banner h2 { color: #0f2b5c; font-size: 1.6rem; font-weight: 800; margin-bottom: 8px; }
.od-banner p { color: #475569; font-size: 0.95rem; font-weight: 500; }
.od-banner .btn { color: #0f2b5c !important; font-weight: 700; }
.od-banner-dog { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: right center; z-index: 0; opacity: 0.6; }
.od-card { background: #ffffff; border-radius: 16px; padding: 20px 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.03); border: 1px solid #f1f5f9; }
.od-stat-card { background: #ffffff; border-radius: 16px; padding: 16px 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.03); border: 1px solid #f1f5f9; display: flex; align-items: center; gap: 16px; transition: transform 0.2s ease; }
.od-stat-card:hover { transform: translateY(-4px); box-shadow: 0 8px 16px rgba(0,0,0,0.06); }
.od-stat-icon { width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; }
.od-stat-val { font-size: 1.5rem; font-weight: 800; line-height: 1; }
.od-stat-lbl { font-size: 0.8rem; font-weight: 600; color: #64748b; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
.od-table { margin: 0; font-size: 0.9rem; }
.od-table thead th { background: #f8fafc; color: #475569; font-weight: 700; border-bottom: 2px solid #e2e8f0; padding: 12px 16px; }
.od-table tbody td { padding: 14px 16px; border-bottom: 1px solid #f1f5f9; color: #334155; }
.od-search { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px 16px; font-size: 0.9rem; }
.od-search:focus { background: #ffffff; border-color: #0ea5e9; box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.1); outline: none; }
.btn-primary-custom { background: #0ea5e9; color: #fff; font-weight: 600; border-radius: 12px; border: 0; padding: 10px 20px; transition: all 0.2s; }
.btn-primary-custom:hover { background: #0284c7; color: #fff; }
@media (max-width: 991px) { .od-layout { flex-direction: column; } .od-sidebar { width: 100%; border-right: 0; border-bottom: 1px solid #e2e8f0; } .od-main { padding: 16px; max-height: none; } .od-banner-dog { display: none; } }
`;

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS = ["L", "M", "X", "J", "V", "S", "D"];

/* ===================== COMPONENTES REUTILIZABLES ===================== */
function BannerSeccion({ titulo, subtitulo }) {
  return (
    <section className="od-banner">
      <div className="od-banner-content">
        <h2>{titulo}</h2>
        <p>{subtitulo}</p>
      </div>
      <img src="/Barra.jpeg" alt="Mascota" className="od-banner-dog" onError={(e) => { e.target.style.display = 'none'; }} />
    </section>
  );
}

function ResumenRecepcion({ citasHoy, pagosPendientes, pacientesNuevos, facturasMes, pqrsPendientes }) {
  const tarjetas = [
    { titulo: 'Citas Hoy', valor: citasHoy, icono: '📅', color: '#2563eb', fondo: '#eff6ff' },
    { titulo: 'PQRS Pendientes', valor: pqrsPendientes, icono: '📝', color: '#d97706', fondo: '#fffbeb' },
    { titulo: 'Pacientes Nuevos', valor: pacientesNuevos, icono: '🐾', color: '#059669', fondo: '#ecfdf5' },
    { titulo: 'Facturas Mes', valor: facturasMes, icono: '📄', color: '#0891b2', fondo: '#ecfeff' },
    { titulo: 'Pagos Pendientes', valor: pagosPendientes, icono: '💳', color: '#7c3aed', fondo: '#f5f3ff' }
  ];
  return (
    <div className="row g-3 mb-4">
      {tarjetas.map((item, index) => (
        <div className="col-12 col-sm-6 col-xl-3" key={index}>
          <div className="od-stat-card" style={{ background: item.fondo }}>
            <div className="od-stat-icon" style={{ background: '#ffffff', color: item.color }}>{item.icono}</div>
            <div>
              <div className="od-stat-val" style={{ color: item.color }}>{item.valor}</div>
              <div className="od-stat-lbl">{item.titulo}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function MiniCalendario({ citas }) {
  const [ref, setRef] = useState(new Date());
  const year = ref.getFullYear();
  const month = ref.getMonth();
  const ahora = new Date();
  const fechasConCitas = new Set(citas.map((cita) => cita.fecha).filter(Boolean));
  const celdas = useMemo(() => {
    const primerDia = (new Date(year, month, 1).getDay() + 6) % 7;
    const total = new Date(year, month + 1, 0).getDate();
    return [...Array(primerDia).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  }, [year, month]);

  return (
    <div className="od-calendar">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <button className="od-cal-nav" onClick={() => setRef(new Date(year, month - 1, 1))}>‹</button>
        <span className="od-cal-title"> {MESES[month]} {year}</span>
        <button className="od-cal-nav" onClick={() => setRef(new Date(year, month + 1, 1))}>›</button>
      </div>
      <div className="od-cal-grid">
        {DIAS.map((d) => (<span key={d} className="od-cal-head">{d}</span>))}
        {celdas.map((d, i) => d ? (
          <span
            key={i}
            className={`od-cal-day ${year === ahora.getFullYear() && month === ahora.getMonth() && d === ahora.getDate() ? 'today' : ''} ${fechasConCitas.has(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`) ? 'has-appointments' : ''}`}
            title={fechasConCitas.has(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`) ? 'Hay citas programadas' : undefined}
          >{d}</span>
        ) : (<span key={i} />))}
      </div>
    </div>
  );
}

/* ===================== COMPONENTE PRINCIPAL ===================== */
export const RecepcionDashboard = () => {
  const navigate = useNavigate();
  const usuarioActual = leerUsuarioActual();
  const nombreActual = usuarioActual?.nombre || usuarioActual?.correo || 'Recepción';
  const [seccionActiva, setSeccionActiva] = useState('dashboard');
  const [busqueda, setBusqueda] = useState('');

  const [citas, setCitas] = useState([]);
  const [mascotas, setMascotas] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [atencionesInternas, setAtencionesInternas] = useState([]);
  const [pqrs, setPqrs] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [veterinarios, setVeterinarios] = useState([]);
  const [sedes, setSedes] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [cargando, setCargando] = useState({
    citas: true, mascotas: true, pagos: true, atenciones: true, pqrs: true, catalogos: true
  });
  const [erroresCarga, setErroresCarga] = useState({});
  const [cargandoHorarios, setCargandoHorarios] = useState(false);
  const [errorHorarios, setErrorHorarios] = useState('');
  const [horarios, setHorarios] = useState([]);
  const [modalCita, setModalCita] = useState(false);
  const [guardandoCita, setGuardandoCita] = useState(false);
  const [citasActualizando, setCitasActualizando] = useState({});
  const [formCita, setFormCita] = useState({
    cliente: '', mascota: '', veterinario: '', sede: '', servicio: '',
    fecha: new Date().toLocaleDateString('en-CA'), hora: '', observaciones: ''
  });
  const [modalAtencion, setModalAtencion] = useState(false);
  const [guardandoAtencion, setGuardandoAtencion] = useState(false);
  const [formAtencion, setFormAtencion] = useState({
    mascota: '', veterinario: '', motivo: '', diagnostico: '', notas: '', costo: ''
  });
  const [facturaSeleccionada, setFacturaSeleccionada] = useState(null);
  const [cargandoFactura, setCargandoFactura] = useState(false);
  const [pagosActualizando, setPagosActualizando] = useState({});
  const [atencionesActualizando, setAtencionesActualizando] = useState({});
  const [guardandoPqrs, setGuardandoPqrs] = useState(false);
  const [mascotasHistoriaClinica, setMascotasHistoriaClinica] = useState([]);
  const [cargandoMascotasHistoria, setCargandoMascotasHistoria] = useState(false);
  const [errorMascotasHistoria, setErrorMascotasHistoria] = useState('');

  // Estados para el Modal de Gestión de PQRS
  const [pqrsSeleccionada, setPqrsSeleccionada] = useState(null);
  const [formRespuesta, setFormRespuesta] = useState({
    estado: 'Pendiente',
    respuesta: '',
    mascotaHistoriaClinica: '',
  });

  const cargarSeccion = useCallback(async (seccion) => {
    setCargando((actual) => ({ ...actual, [seccion]: true }));
    setErroresCarga((actual) => ({ ...actual, [seccion]: '' }));
    try {
      if (seccion === 'citas') {
        setCitas(await obtenerTodasLasCitas());
      } else if (seccion === 'mascotas') {
        const lista = await listarTodasLasPaginas(mascotasApi.list, 'mascotas');
        setMascotas(lista.map(mapearMascotaRecepcion));
      } else if (seccion === 'pagos') {
        const lista = await listarTodasLasPaginas(pagosApi.list, 'pagos');
        setPagos(lista.map(mapearPagoRecepcion));
      } else if (seccion === 'atenciones') {
        const lista = await listarTodasLasPaginas(atencionesInternasApi.list, 'atenciones');
        setAtencionesInternas(lista.map(mapearAtencionRecepcion));
      } else if (seccion === 'pqrs') {
        const lista = await listarTodasLasPaginas(pqrsApi.list, 'solicitudes');
        setPqrs(lista.map(mapearPqrsRecepcion));
      } else if (seccion === 'catalogos') {
        const [listaClientes, listaVeterinarios, listaSedes, listaServicios] = await Promise.all([
          listarTodasLasPaginas(clientesApi.list, 'clientes'),
          empleadosApi.listActiveVeterinarians(),
          listarTodasLasPaginas(sedesApi.list, 'sedes'),
          listarTodasLasPaginas(
            (params) => serviciosApi.list({ ...params, estado: 'activo' }),
            'servicios'
          )
        ]);
        const listaVeterinariosData = listaVeterinarios.data?.data?.veterinarios;
        if (!Array.isArray(listaVeterinariosData)) {
          throw new Error('El backend devolvió un formato de veterinarios inesperado.');
        }
        setClientes(listaClientes);
        setVeterinarios(listaVeterinariosData);
        setSedes(listaSedes);
        setServicios(listaServicios);
      }
    } catch (error) {
      setErroresCarga((actual) => ({
        ...actual,
        [seccion]: error.message || `No se pudieron cargar ${seccion}.`
      }));
    } finally {
      setCargando((actual) => ({ ...actual, [seccion]: false }));
    }
  }, []);

  useEffect(() => {
    ['citas', 'mascotas', 'pagos', 'atenciones', 'pqrs', 'catalogos'].forEach(cargarSeccion);
  }, [cargarSeccion]);

  // 2. Unir citas con datos de mascotas
  const citasConDetalles = useMemo(() => {
    return citas.map(c => {
      const mascota = mascotas.find(m => String(m.id) === String(c.mascotaId)) || {};
      return {
        ...c,
        paciente: c.paciente || mascota.nombre || 'Desconocido',
        dueno: c.dueno || mascota.tutor || 'Desconocido',
        veterinario: c.veterinario || 'Veterinario'
      };
    });
  }, [citas, mascotas]);

  const hoy = new Date().toLocaleDateString('en-CA');
  const citasDelDia = citasConDetalles.filter((cita) => cita.fecha === hoy);
  const citaActiva = citasConDetalles.find(c =>
    ['Pendiente', 'Confirmada', 'Llegó', 'En atención'].includes(c.estado)
  );
  const pagosPendientesCount = pagos.filter(p => p.estado === 'Pendiente').length;
  const pqrsPendientesCount = pqrs.filter(p => p.estado === 'Pendiente' || p.estado === 'En proceso').length;
  const mesActual = new Date();
  const pacientesNuevos = mascotas.filter((mascota) => {
    const creada = new Date(mascota.createdAt);
    return !Number.isNaN(creada.getTime()) &&
      creada.getMonth() === mesActual.getMonth() &&
      creada.getFullYear() === mesActual.getFullYear();
  }).length;
  const facturasMes = pagos.filter((pago) => {
    const fechaPago = new Date(pago.fecha);
    return !Number.isNaN(fechaPago.getTime()) &&
      fechaPago.getMonth() === mesActual.getMonth() &&
      fechaPago.getFullYear() === mesActual.getFullYear();
  }).length;

  const citasFiltradas = citasDelDia.filter(c =>
    c.dueno.toLowerCase().includes(busqueda.toLowerCase()) ||
    c.paciente.toLowerCase().includes(busqueda.toLowerCase())
  );

  // 3. ACCIONES FUNCIONALES
  const actualizarCitaEnLista = (respuesta) => {
    const citaActualizada = respuesta.data?.data;
    if (!citaActualizada || typeof citaActualizada !== 'object') {
      throw new Error('El backend no devolvió la cita actualizada.');
    }

    const citaMapeada = mapearCita(citaActualizada);
    setCitas((prev) => prev.map((cita) => (
      cita.id === citaMapeada.id ? citaMapeada : cita
    )));
  };

  const actualizarEstadoCita = async (cita, estado, mensajeExito) => {
    setCitasActualizando((actual) => ({ ...actual, [cita.id]: true }));
    try {
      const respuesta = await citasApi.updateState(cita.id, estado);
      actualizarCitaEnLista(respuesta);
      mostrarNotificacion('success', mensajeExito);
    } catch (error) {
      mostrarNotificacion('error', error.message || 'No se pudo actualizar el estado de la cita.');
    } finally {
      setCitasActualizando((actual) => ({ ...actual, [cita.id]: false }));
    }
  };

  useEffect(() => {
    if (
      !modalCita ||
      !formCita.fecha ||
      !formCita.veterinario ||
      !formCita.sede ||
      !formCita.servicio
    ) {
      setHorarios([]);
      setErrorHorarios('');
      return undefined;
    }

    let vigente = true;
    setCargandoHorarios(true);
    setErrorHorarios('');
    disponibilidadApi.list({
      fecha: formCita.fecha,
      empleado: formCita.veterinario,
      sede: formCita.sede,
      servicio: formCita.servicio
    }).then((respuesta) => {
      const lista = respuesta.data?.data?.horarios;
      if (!Array.isArray(lista)) throw new Error('El backend devolvió horarios en un formato inesperado.');
      if (vigente) setHorarios(lista);
    }).catch((error) => {
      if (vigente) {
        setHorarios([]);
        setErrorHorarios(error.message || 'No se pudieron consultar los horarios.');
      }
    }).finally(() => {
      if (vigente) setCargandoHorarios(false);
    });

    return () => { vigente = false; };
  }, [
    modalCita,
    formCita.fecha,
    formCita.veterinario,
    formCita.sede,
    formCita.servicio
  ]);

  const abrirNuevaCita = () => {
    setFormCita({
      cliente: '', mascota: '', veterinario: '', sede: '', servicio: '',
      fecha: hoy, hora: '', observaciones: ''
    });
    setModalCita(true);
  };

  const guardarNuevaCita = async (e) => {
    e.preventDefault();
    if (!formCita.cliente || !formCita.mascota || !formCita.veterinario ||
      !formCita.sede || !formCita.servicio || !formCita.fecha || !formCita.hora) {
      mostrarNotificacion('warning', 'Completa los datos de la cita y selecciona un horario disponible.');
      return;
    }
    setGuardandoCita(true);
    try {
      const fechaInicio = new Date(`${formCita.fecha}T${formCita.hora}:00`);
      if (Number.isNaN(fechaInicio.getTime())) throw new Error('La fecha y hora no son válidas.');
      const respuesta = await citasApi.create({
        cliente: formCita.cliente,
        mascota: formCita.mascota,
        empleado: formCita.veterinario,
        sede: formCita.sede,
        servicio: formCita.servicio,
        fechaInicio: fechaInicio.toISOString(),
        observaciones: formCita.observaciones.trim()
      });
      const citaCreada = respuesta.data?.data;
      if (!citaCreada) throw new Error('El servidor no devolvió la cita creada.');
      setCitas((actuales) => [...actuales, mapearCita(citaCreada)]);
      setModalCita(false);
      mostrarNotificacion('success', 'Cita creada correctamente.');
    } catch (error) {
      mostrarNotificacion('error', error.message || 'No se pudo crear la cita.');
    } finally {
      setGuardandoCita(false);
    }
  };

  const confirmarLlegada = async (cita) => {
    const resultado = await Swal.fire({
      title: 'Confirmar llegada', text: `¿Confirmar la llegada de ${cita.paciente}?`, icon: 'question',
      showCancelButton: true, confirmButtonColor: '#10b981', cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, confirmar', cancelButtonText: 'Cancelar'
    });
    if (!resultado.isConfirmed) return;

    await actualizarEstadoCita(cita, 'LLEGO', `Llegada de ${cita.paciente} registrada`);
  };

  const marcarInasistencia = async (cita) => {
    const resultado = await Swal.fire({
      title: 'Registrar inasistencia',
      text: `¿Marcar como inasistente a ${cita.paciente}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d97706',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, registrar',
      cancelButtonText: 'Cancelar'
    });
    if (!resultado.isConfirmed) return;
    await actualizarEstadoCita(cita, 'NO_ASISTIO', `Inasistencia de ${cita.paciente} registrada`);
  };

  const iniciarAtencionCita = async (cita) => {
    await actualizarEstadoCita(cita, 'EN_ATENCION', `Atención de ${cita.paciente} iniciada`);
  };

  const cancelarCita = async (cita) => {
    const resultado = await Swal.fire({
      title: 'Cancelar cita', text: `¿Estás seguro de cancelar la cita de ${cita.paciente}?`, icon: 'warning',
      showCancelButton: true, confirmButtonColor: '#ef4444', cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, cancelar', cancelButtonText: 'No, mantener'
    });
    if (!resultado.isConfirmed) return;

    try {
      const respuesta = await citasApi.cancel(
        cita.id,
        'Cancelada por Recepción desde el panel'
      );
      actualizarCitaEnLista(respuesta);
      mostrarNotificacion('success', `Cita de ${cita.paciente} cancelada`);
    } catch (error) {
      mostrarNotificacion('error', error.message || 'No se pudo cancelar la cita.');
    }
  };

  const reprogramarCita = (cita) => {
    Swal.fire({
      title: 'Reprogramar cita',
      html: `<label class="form-label text-start d-block">Nueva Fecha</label><input type="date" class="form-control mb-3" id="nuevaFecha" value="${cita.fecha || ''}"><label class="form-label text-start d-block">Nueva Hora</label><input type="time" class="form-control" id="nuevaHora" value="${cita.hora || ''}">`,
      showCancelButton: true, confirmButtonColor: '#0ea5e9', cancelButtonColor: '#64748b',
      confirmButtonText: 'Reprogramar', cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const fecha = document.getElementById('nuevaFecha').value;
        const hora = document.getElementById('nuevaHora').value;
        if (!fecha || !hora) { Swal.showValidationMessage('Por favor completa fecha y hora'); return false; }
        return { fecha, hora };
      }
    }).then(async (result) => {
      if (!result.isConfirmed) return;

      const fechaInicio = new Date(`${result.value.fecha}T${result.value.hora}:00`);
      if (Number.isNaN(fechaInicio.getTime())) {
        mostrarNotificacion('error', 'La fecha u hora seleccionada no es válida.');
        return;
      }

      try {
        const respuesta = await citasApi.update(cita.id, {
          fechaInicio: fechaInicio.toISOString(),
          estado: 'CONFIRMADA'
        });
        actualizarCitaEnLista(respuesta);
        mostrarNotificacion('success', `Cita de ${cita.paciente} reprogramada`);
      } catch (error) {
        mostrarNotificacion('error', error.message || 'No se pudo reprogramar la cita.');
      }
    });
  };

  const registrarPago = (cita) => {
    if (!cita?.id) {
      mostrarNotificacion('warning', 'Selecciona una cita o atención antes de registrar el pago.');
      return;
    }
    Swal.fire({
      title: 'Registrar Pago',
      text: `Paciente: ${cita.paciente || 'Atención sin cita'}`,
      html: '<label class="form-label text-start d-block">Monto</label><input type="number" min="0.01" step="0.01" class="form-control mb-3" id="montoPago" placeholder="Monto en COP"><label class="form-label text-start d-block">Método de Pago</label><select class="form-select mb-3" id="metodoPago"><option value="EFECTIVO">Efectivo</option><option value="TARJETA">Tarjeta</option><option value="TRANSFERENCIA">Transferencia</option></select><label class="form-label text-start d-block">Estado</label><select class="form-select" id="estadoPago"><option value="PAGADO">Pagado</option><option value="PENDIENTE">Pendiente</option></select>',
      showCancelButton: true, confirmButtonColor: '#10b981', confirmButtonText: 'Registrar Pago', cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const monto = document.getElementById('montoPago').value;
        const metodo = document.getElementById('metodoPago').value;
        const estado = document.getElementById('estadoPago').value;
        if (!monto || monto <= 0) { Swal.showValidationMessage('Ingresa un monto válido'); return false; }
        return { monto: Number(monto), metodo, estado };
      }
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
            const nuevoPago = {
              [cita.referencia || 'cita']: cita.id,
              monto: result.value.monto,
              metodo: result.value.metodo,
              estado: result.value.estado
            };
            const respuesta = await pagosApi.create(nuevoPago);
            const pagoGuardado = respuesta.data?.data;
            if (!pagoGuardado) throw new Error('El servidor no devolvió el pago registrado.');
            setPagos((prev) => [mapearPagoRecepcion(pagoGuardado), ...prev]);
            mostrarNotificacion('success', `Pago de $${nuevoPago.monto.toLocaleString()} registrado`);
          } catch (error) {
            mostrarNotificacion('error', error.message || 'No se pudo registrar el pago');
          }
      }
    });
  };

  const guardarConsultaRecepcion = async (e) => {
    e.preventDefault();
    const nuevaAtencion = {
      mascota: formAtencion.mascota,
      veterinario: formAtencion.veterinario,
      motivo: formAtencion.motivo.trim(),
      diagnostico: formAtencion.diagnostico.trim(),
      notas: formAtencion.notas.trim(),
      costo: Number(formAtencion.costo)
    };
    if (!nuevaAtencion.mascota || !nuevaAtencion.veterinario || !nuevaAtencion.motivo ||
      !Number.isFinite(nuevaAtencion.costo) || nuevaAtencion.costo < 0) {
      mostrarNotificacion('warning', 'Completa los campos obligatorios de la atención.');
      return;
    }
    setGuardandoAtencion(true);
    try {
      const respuesta = await atencionesInternasApi.create(nuevaAtencion);
      const atencionGuardada = respuesta.data?.data;
      if (!atencionGuardada) throw new Error('El servidor no devolvió la atención registrada.');
      setAtencionesInternas((actuales) => [
          mapearAtencionRecepcion(atencionGuardada),
          ...actuales
      ]);
      setModalAtencion(false);
      setFormAtencion({ mascota: '', veterinario: '', motivo: '', diagnostico: '', notas: '', costo: '' });
      mostrarNotificacion('success', 'Atención interna registrada correctamente.');
    } catch (error) {
      mostrarNotificacion('error', error.message || 'No se pudo registrar la atención interna.');
    } finally {
      setGuardandoAtencion(false);
    }
  };

  const cambiarEstadoAtencion = async (atencion, estado) => {
    setAtencionesActualizando((actuales) => ({ ...actuales, [atencion.id]: true }));
    try {
      const respuesta = await atencionesInternasApi.updateState(atencion.id, estado);
      const actualizada = respuesta.data?.data;
      if (!actualizada) throw new Error('El servidor no devolvió la atención actualizada.');
      setAtencionesInternas((actuales) => actuales.map((item) =>
          item.id === atencion.id ? mapearAtencionRecepcion(actualizada) : item
      ));
      mostrarNotificacion('success', 'Estado de la atención actualizado.');
    } catch (error) {
      mostrarNotificacion('error', error.message || 'No se pudo actualizar la atención.');
    } finally {
      setAtencionesActualizando((actuales) => ({ ...actuales, [atencion.id]: false }));
    }
  };

  const abrirFactura = async (id) => {
    setCargandoFactura(true);
    try {
      const respuesta = await pagosApi.getById(id);
      const pago = respuesta.data?.data;
      if (!pago) throw new Error('El servidor no devolvió la factura.');
      setFacturaSeleccionada(pago);
    } catch (error) {
      mostrarNotificacion('error', error.message || 'No se pudo consultar la factura.');
    } finally {
      setCargandoFactura(false);
    }
  };

  const marcarPagoPagado = async (pago) => {
    setPagosActualizando((actuales) => ({ ...actuales, [pago.id]: true }));
    try {
      const respuesta = await pagosApi.updateState(pago.id, 'PAGADO');
      const actualizado = respuesta.data?.data;
      if (!actualizado) throw new Error('El servidor no devolvió el pago actualizado.');
      setPagos((actuales) => actuales.map((item) =>
        item.id === pago.id ? mapearPagoRecepcion(actualizado) : item
      ));
      setFacturaSeleccionada((actual) =>
        actual && String(actual._id || actual.id) === pago.id ? actualizado : actual
      );
      mostrarNotificacion('success', 'Pago marcado como pagado.');
    } catch (error) {
      mostrarNotificacion('error', error.message || 'No se pudo actualizar el estado del pago.');
    } finally {
      setPagosActualizando((actuales) => ({ ...actuales, [pago.id]: false }));
    }
  };

  // 👈 FUNCIONES DE GESTIÓN DE PQRS
  const abrirGestionPqrs = async (p) => {
    setPqrsSeleccionada(p);
    setFormRespuesta({
      estado: p.estado,
      respuesta: p.respuesta || '',
      mascotaHistoriaClinica: p.mascotaHistoriaClinica?.id || '',
    });
    setMascotasHistoriaClinica([]);
    setErrorMascotasHistoria('');
    if (!esSolicitudHistoriaClinica(p) || p.mascotaHistoriaClinica?.id) return;

    setCargandoMascotasHistoria(true);
    try {
      const listaMascotas = await listarTodasLasPaginas(
        (params) => mascotasApi.list({ ...params, cliente: p.clienteId }),
        'mascotas'
      );
      setMascotasHistoriaClinica(listaMascotas);
      if (listaMascotas.length === 0) {
        setErrorMascotasHistoria('El cliente no tiene mascotas disponibles para adjuntar su historia clínica.');
      }
    } catch (error) {
      setErrorMascotasHistoria(error.message || 'No se pudieron cargar las mascotas del cliente.');
    } finally {
      setCargandoMascotasHistoria(false);
    }
  };

  const guardarGestionPqrs = async () => {
    if (formRespuesta.estado === 'Resuelto' && !formRespuesta.respuesta.trim()) {
      mostrarNotificacion('warning', 'Debes escribir una respuesta antes de resolver la PQRS.');
      return;
    }
    const adjuntarHistoriaClinica =
      formRespuesta.estado === 'Resuelto' && esSolicitudHistoriaClinica(pqrsSeleccionada);
    const mascotaHistoriaClinica =
      formRespuesta.mascotaHistoriaClinica || pqrsSeleccionada.mascotaHistoriaClinica?.id;
    if (adjuntarHistoriaClinica && !mascotaHistoriaClinica) {
      mostrarNotificacion('warning', 'Selecciona la mascota antes de resolver y adjuntar la historia clínica.');
      return;
    }

    setGuardandoPqrs(true);
    try {
      const resultado = await pqrsApi.update(pqrsSeleccionada.id, {
        estado: formRespuesta.estado,
        respuesta: formRespuesta.respuesta,
        ...(adjuntarHistoriaClinica ? { mascotaHistoriaClinica } : {}),
      });
      const solicitudActualizada = resultado.data?.data;
      if (!solicitudActualizada) {
        throw new Error('El servidor no devolvió la PQRS actualizada.');
      }
      setPqrs(prev => prev.map(p =>
        p.id === pqrsSeleccionada.id ? mapearPqrsRecepcion(solicitudActualizada) : p
      ));
      setPqrsSeleccionada(null);
      mostrarNotificacion('success', 'PQRS actualizada correctamente');
    } catch (error) {
      mostrarNotificacion('error', error.message || 'No se pudo actualizar la PQRS');
    } finally {
      setGuardandoPqrs(false);
    }
  };

  const cerrarSesion = () => {
    Swal.fire({
      title: '¿Cerrar sesión?', text: '¿Estás seguro de que deseas salir del sistema?', icon: 'question',
      showCancelButton: true, confirmButtonColor: '#ef4444', cancelButtonColor: '#94a3b8',
      confirmButtonText: 'Sí, salir', cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        clearAuthSession();
        navigate('/login');
      }
    });
  };

  const menu = [
    { key: 'dashboard', label: 'Dashboard', icon: '🐾' },
    { key: 'agenda', label: 'Agenda', icon: '📅' },
    { key: 'pacientes', label: 'Pacientes', icon: '🐶' },
    { key: 'pagos', label: 'Pagos & Recibos', icon: '💳' },
    { key: 'atencion', label: 'Atención al Cliente', icon: '⚙️', badge: pqrsPendientesCount } // 👈 BADGE EN MENÚ
  ];

  return (
    <div className="od-layout">
      <style>{CSS}</style>

      <aside className="od-sidebar">
        <img src="/public/logo.jpeg" alt="Zoolomascotas MX" className="od-logo" onError={(e) => { e.target.src = '/Logo.jpg'; }} />
        <nav className="od-nav">
          {menu.map((item) => (
            <button key={item.key} className={`od-nav-item ${seccionActiva === item.key ? 'active' : ''}`} onClick={() => setSeccionActiva(item.key)}>
              <span>{item.icon}</span>
              <span className="flex-grow-1">{item.label}</span>
              {item.badge > 0 && <span className="badge rounded-pill bg-danger">{item.badge}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-3 mb-2"><MiniCalendario citas={citas} /></div>
        <button className="od-logout" onClick={cerrarSesion}><span>🚪</span> Cerrar Sesión</button>
      </aside>

      <main className="od-main">
        <header className="d-flex justify-content-between align-items-center mb-4">
          <div>
            <h1 className="od-header-title">Zoolomascotas MX</h1>
            <span className="od-header-sub">Panel de Recepción</span>
          </div>
          <div className="d-flex align-items-center gap-3">
            {/* 👈 CAMPANITA CON CONTADOR DE PQRS */}
            <button className="od-bell" aria-label="Notificaciones" style={{ position: 'relative' }}>
              🔔
              {pqrsPendientesCount > 0 && <span className="od-bell-badge">{pqrsPendientesCount}</span>}
            </button>
            <div className="od-user-card">
              <div className="text-end">
                <div className="fw-bold" style={{ fontSize: "0.9rem", lineHeight: "1.1" }}>{nombreActual}</div>
                <small className="text-muted d-block" style={{ fontSize: "0.75rem" }}>Recepcionista</small>
              </div>
              <div className="od-avatar">{nombreActual.charAt(0).toUpperCase()}</div>
            </div>
          </div>
        </header>

        {/* DASHBOARD */}
        {seccionActiva === 'dashboard' && (
          <>
            <BannerSeccion titulo={`Bienvenida, ${nombreActual}`} subtitulo="Gestiona citas, pagos y atención al cliente desde aquí." />
            <EstadoRecurso cargando={cargando.citas} error={erroresCarga.citas} reintentar={() => cargarSeccion('citas')} />
            <EstadoRecurso cargando={cargando.mascotas} error={erroresCarga.mascotas} reintentar={() => cargarSeccion('mascotas')} />
            <EstadoRecurso cargando={cargando.pagos} error={erroresCarga.pagos} reintentar={() => cargarSeccion('pagos')} />
            <EstadoRecurso cargando={cargando.pqrs} error={erroresCarga.pqrs} reintentar={() => cargarSeccion('pqrs')} />
            <ResumenRecepcion citasHoy={citasDelDia.length} pagosPendientes={pagosPendientesCount} pacientesNuevos={pacientesNuevos} facturasMes={facturasMes} pqrsPendientes={pqrsPendientesCount} />

            <Row className="g-3 mb-4">
              <Col lg={8}>
                <Card className="border-0 shadow-sm rounded-4 p-4 bg-white h-100">
                  {citaActiva ? (
                    <>
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <div className="d-flex align-items-center gap-3">
                          <div className="rounded-circle border border-primary border-2 p-1" style={{ width: '50px', height: '50px', background: '#e0f2fe' }}>
                            <div className="w-100 h-100 rounded-circle d-flex align-items-center justify-content-center" style={{ fontSize: '1.5rem' }}>
                              {String(citaActiva.especie).toUpperCase() === 'GATO' ? '🐱' : '🐕'}
                            </div>
                          </div>
                          <div>
                            <h5 className="fw-bold text-primary mb-0">{citaActiva.paciente}</h5>
                            <small className="text-muted">Dueño: {citaActiva.dueno} | 📍 {citaActiva.sedeNombre}</small>
                          </div>
                        </div>
                        <Badge bg={citaActiva.estado === 'Confirmada' ? 'success' : 'warning'} className="rounded-pill px-3 py-2">
                          Estado: {citaActiva.estado}
                        </Badge>
                      </div>
                      <div className="d-flex gap-2 mt-3">
                        {['Pendiente', 'Confirmada'].includes(citaActiva.estado) && <Button variant="success" className="rounded-pill fw-bold flex-grow-1 border-0 py-2" disabled={citasActualizando[citaActiva.id]} onClick={() => confirmarLlegada(citaActiva)}>Registrar Llegada</Button>}
                        {citaActiva.estado === 'Llegó' && <Button variant="primary" className="rounded-pill fw-bold flex-grow-1 border-0 py-2" disabled={citasActualizando[citaActiva.id]} onClick={() => iniciarAtencionCita(citaActiva)}>Iniciar Atención</Button>}
                        {['Pendiente', 'Confirmada', 'Llegó'].includes(citaActiva.estado) && <Button variant="outline-warning" className="rounded-pill fw-bold flex-grow-1 py-2" disabled={citasActualizando[citaActiva.id] || !puedeMarcarInasistencia(citaActiva)} onClick={() => marcarInasistencia(citaActiva)} title="Disponible después de la hora de la cita">Inasistencia</Button>}
                        <Button variant="danger" className="rounded-pill fw-bold flex-grow-1 border-0 py-2" disabled={!['Pendiente', 'Confirmada'].includes(citaActiva.estado)} onClick={() => cancelarCita(citaActiva)}>Cancelar Cita</Button>
                        <Button variant="warning" className="rounded-pill fw-bold flex-grow-1 border-0 text-white py-2" disabled={!['Pendiente', 'Confirmada'].includes(citaActiva.estado)} onClick={() => reprogramarCita(citaActiva)}>Reprogramar</Button>
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-4 text-muted">No hay citas pendientes para mostrar.</div>
                  )}
                </Card>
              </Col>

              <Col lg={4}>
                <Card className="border-0 shadow-sm rounded-4 p-3 bg-white h-100">
                  <h6 className="fw-bold text-primary mb-2">Pagos y comprobantes</h6>
                  <p className="small text-muted">Registra el valor y método de pago de una cita real.</p>
                  <Button variant="success" className="w-100 rounded-pill fw-bold border-0 py-2 mt-auto" disabled={!citaActiva} onClick={() => citaActiva && registrarPago(citaActiva)}>
                    Registrar pago
                  </Button>
                </Card>
              </Col>
            </Row>

            <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold text-dark mb-0">Citas del día</h5>
                <Button className="btn-primary-custom" onClick={abrirNuevaCita}>+ Nueva cita</Button>
                <Form.Control type="text" placeholder="🔍 Buscar por mascota o dueño..." className="od-search" style={{ maxWidth: '280px' }} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              </div>
              <EstadoRecurso cargando={cargando.citas} error={erroresCarga.citas} reintentar={() => cargarSeccion('citas')} />
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr><th>Hora</th><th>Dueño</th><th>Paciente</th><th>Servicio</th><th>Estado</th><th>Acciones</th></tr>
                </thead>
                <tbody>
                  {citasFiltradas.map((c) => (
                    <tr key={c.id}>
                      <td className="fw-semibold">{c.hora || 'N/A'}</td>
                      <td>{c.dueno}</td>
                      <td className="fw-bold">{c.paciente}</td>
                      <td>{c.motivo || c.servicio || 'N/A'}</td>
                      <td><Badge bg={c.estado === 'Confirmada' || c.estado === 'Atendida' ? 'success' : c.estado === 'Cancelada' ? 'danger' : 'warning'} className="rounded-pill px-3 py-1">{c.estado}</Badge></td>
                      <td>
                        {['Pendiente', 'Confirmada'].includes(c.estado) && <Button size="sm" variant="outline-primary" className="rounded-pill me-1" disabled={citasActualizando[c.id]} onClick={() => confirmarLlegada(c)} title="Registrar llegada">Llegó</Button>}
                        {c.estado === 'Llegó' && <Button size="sm" variant="outline-primary" className="rounded-pill me-1" disabled={citasActualizando[c.id]} onClick={() => iniciarAtencionCita(c)} title="Iniciar atención">Atender</Button>}
                        {['Pendiente', 'Confirmada', 'Llegó'].includes(c.estado) && <Button size="sm" variant="outline-warning" className="rounded-pill me-1" disabled={citasActualizando[c.id] || !puedeMarcarInasistencia(c)} onClick={() => marcarInasistencia(c)} title="Disponible después de la hora de la cita">Inasistencia</Button>}
                        <Button size="sm" variant="outline-warning" className="rounded-pill" disabled={!['Pendiente', 'Confirmada'].includes(c.estado)} onClick={() => reprogramarCita(c)} title="Reprogramar">↻</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          </>
        )}

        {/* AGENDA */}
        {seccionActiva === 'agenda' && (
          <>
            <BannerSeccion titulo="Agenda Completa" subtitulo="Visualiza y gestiona todas las citas programadas." />
            <ResumenRecepcion citasHoy={citasDelDia.length} pagosPendientes={pagosPendientesCount} pacientesNuevos={pacientesNuevos} facturasMes={facturasMes} pqrsPendientes={pqrsPendientesCount} />
            <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
              <div className="d-flex justify-content-end mb-3">
                <Button className="btn-primary-custom" onClick={abrirNuevaCita}>+ Nueva cita</Button>
              </div>
              <EstadoRecurso cargando={cargando.citas} error={erroresCarga.citas} reintentar={() => cargarSeccion('citas')} />
              <Table responsive hover className="align-middle">
                <thead><tr><th>Fecha</th><th>Hora</th><th>Paciente</th><th>Dueño</th><th>Servicio</th><th>Profesional</th><th>Estado</th><th>Acciones</th></tr></thead>
                <tbody>
                  {citasConDetalles.map((c) => (
                    <tr key={c.id}>
                      <td>{c.fecha}</td><td>{c.hora}</td><td className="fw-bold">{c.paciente}</td><td>{c.dueno}</td>
                      <td>{c.motivo || 'N/A'}</td><td>{c.veterinario}</td>
                      <td><Badge bg={c.estado === 'Confirmada' ? 'success' : c.estado === 'Cancelada' ? 'danger' : 'warning'} className="rounded-pill">{c.estado}</Badge></td>
                      <td>
                        {['Pendiente', 'Confirmada'].includes(c.estado) && <Button size="sm" variant="outline-success" className="me-1" disabled={citasActualizando[c.id]} onClick={() => confirmarLlegada(c)}>Llegó</Button>}
                        {c.estado === 'Llegó' && <Button size="sm" variant="outline-primary" className="me-1" disabled={citasActualizando[c.id]} onClick={() => iniciarAtencionCita(c)}>Iniciar atención</Button>}
                        {['Pendiente', 'Confirmada', 'Llegó'].includes(c.estado) && <Button size="sm" variant="outline-warning" className="me-1" disabled={citasActualizando[c.id] || !puedeMarcarInasistencia(c)} onClick={() => marcarInasistencia(c)} title="Disponible después de la hora de la cita">Inasistencia</Button>}
                        <Button size="sm" variant="outline-danger" disabled={!['Pendiente', 'Confirmada'].includes(c.estado)} onClick={() => cancelarCita(c)}>Cancelar</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          </>
        )}

        {/* PACIENTES */}
        {seccionActiva === 'pacientes' && (
          <>
            <BannerSeccion titulo="Pacientes Registrados" subtitulo="Consulta y gestiona la información de las mascotas." />
            <ResumenRecepcion citasHoy={citasDelDia.length} pagosPendientes={pagosPendientesCount} pacientesNuevos={pacientesNuevos} facturasMes={facturasMes} pqrsPendientes={pqrsPendientesCount} />
            <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold text-dark mb-0">Lista de pacientes</h5>
                <Form.Control type="text" placeholder="🔍 Buscar paciente..." className="od-search" style={{ maxWidth: '300px' }} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              </div>
              <EstadoRecurso cargando={cargando.mascotas} error={erroresCarga.mascotas} reintentar={() => cargarSeccion('mascotas')} />
              <Table responsive hover className="align-middle">
                <thead><tr><th>Nombre</th><th>Especie</th><th>Raza</th><th>Dueño</th><th>Teléfono</th></tr></thead>
                <tbody>
                  {mascotas.filter(m => String(m.nombre || '').toLowerCase().includes(busqueda.toLowerCase()) || String(m.tutor || '').toLowerCase().includes(busqueda.toLowerCase())).map((p) => (
                    <tr key={p.id}>
                      <td className="fw-bold">{p.nombre}</td><td>{p.especie}</td><td>{p.raza || '—'}</td><td>{p.tutor}</td><td>{p.telefono || '—'}</td>
                    </tr>
                  ))}
                  {!cargando.mascotas && !erroresCarga.mascotas && mascotas.length === 0 && (
                    <tr><td colSpan="5" className="text-center text-muted py-3">No hay mascotas registradas.</td></tr>
                  )}
                </tbody>
              </Table>
            </Card>
          </>
        )}

        {/* PAGOS */}
        {seccionActiva === 'pagos' && (
          <>
            <BannerSeccion titulo="Pagos y Recibos" subtitulo="Gestiona los pagos y genera facturas." />
            <ResumenRecepcion citasHoy={citasDelDia.length} pagosPendientes={pagosPendientesCount} pacientesNuevos={pacientesNuevos} facturasMes={facturasMes} pqrsPendientes={pqrsPendientesCount} />
            <Card className="border-0 shadow-sm rounded-4 p-4 bg-white mb-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold text-dark mb-0">Historial de Pagos</h5>
                <Button className="btn-primary-custom" disabled={!citaActiva} onClick={() => registrarPago(citaActiva)}>+ Nuevo Pago</Button>
              </div>
              <EstadoRecurso cargando={cargando.pagos} error={erroresCarga.pagos} reintentar={() => cargarSeccion('pagos')} />
              <Row className="g-3">
                {pagos.map((pago) => (
                  <Col md={4} key={pago.id}>
                    <Card className="border h-100">
                      <Card.Body>
                        <div className="d-flex justify-content-between align-items-start mb-2">
                          <h6 className="fw-bold mb-0">{pago.paciente}</h6>
                          <Badge bg={pago.estado === 'Pagado' ? 'success' : 'warning'} className="rounded-pill">{pago.estado}</Badge>
                        </div>
                        <p className="text-muted small mb-1">{pago.dueno} • {pago.fecha}</p>
                        <h4 className="text-primary fw-bold mb-3">${pago.monto.toLocaleString()}</h4>
                        {pago.estado === 'Pendiente' && <Button variant="outline-success" className="w-100 rounded-pill mb-2" size="sm" disabled={pagosActualizando[pago.id]} onClick={() => marcarPagoPagado(pago)}>{pagosActualizando[pago.id] ? 'Actualizando...' : 'Marcar como pagado'}</Button>}
                        <Button variant="outline-primary" className="w-100 rounded-pill" size="sm" disabled={cargandoFactura} onClick={() => abrirFactura(pago.id)}>
                          {cargandoFactura ? 'Consultando...' : `📄 Ver factura ${pago.numeroFactura || ''}`}
                        </Button>
                      </Card.Body>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Card>
          </>
        )}

        {/* ATENCIÓN AL CLIENTE (PQRS + CONSULTAS INTERNAS) */}
        {seccionActiva === 'atencion' && (
          <>
            <BannerSeccion titulo="Atención al Cliente" subtitulo="Gestiona las PQRS de los clientes y registra consultas internas." />
            <ResumenRecepcion citasHoy={citasDelDia.length} pagosPendientes={pagosPendientesCount} pacientesNuevos={pacientesNuevos} facturasMes={facturasMes} pqrsPendientes={pqrsPendientesCount} />
            
            <Row className="g-4 mb-4">
              {/* 1. PQRS DE CLIENTES (VIENEN DEL SISTEMA) */}
              <Col lg={12}>
                <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="fw-bold text-dark mb-0">📥 PQRS de Clientes</h5>
                    <Badge bg="warning" text="dark" className="rounded-pill px-3 py-2">{pqrsPendientesCount} Pendientes</Badge>
                  </div>
                  <EstadoRecurso cargando={cargando.pqrs} error={erroresCarga.pqrs} reintentar={() => cargarSeccion('pqrs')} />
                  <Table responsive hover className="align-middle">
                    <thead>
                      <tr><th>Fecha</th><th>Cliente</th><th>Tipo</th><th>Asunto</th><th>Historia clínica</th><th>Estado</th><th>Acciones</th></tr>
                    </thead>
                    <tbody>
                      {pqrs.length === 0 ? (
                        <tr><td colSpan="7" className="text-center text-muted py-3">No hay PQRS registradas aún.</td></tr>
                      ) : (
                        pqrs.map((p) => (
                          <tr key={p.id}>
                            <td className="small">{p.fecha}</td>
                            <td className="fw-semibold">{p.nombreCliente}</td>
                            <td><span className="od-chip">{p.tipo}</span></td>
                            <td>{p.asunto}</td>
                            <td>
                              {esSolicitudHistoriaClinica(p) ? (
                                <Badge bg="secondary">
                                  {p.mascotaHistoriaClinica?.nombre
                                    ? `Solicitada · ${p.mascotaHistoriaClinica.nombre}`
                                    : 'Solicitada'}
                                </Badge>
                              ) : '—'}
                            </td>
                            <td>
                              <Badge bg={p.estado === 'Resuelto' ? 'success' : p.estado === 'En proceso' ? 'info' : 'warning'} className="rounded-pill px-3 py-1">
                                {p.estado}
                              </Badge>
                            </td>
                            <td>
                              <Button size="sm" variant="outline-primary" className="rounded-pill" onClick={() => abrirGestionPqrs(p)} disabled={p.estado === 'Resuelto'}>
                                {p.estado === 'Resuelto' ? 'Resuelta' : 'Gestionar'}
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </Table>
                </Card>
              </Col>

              {/* 2. CONSULTAS INTERNAS (REGISTRO MANUAL POR TELÉFONO/PRESENCIAL) */}
              <Col lg={12}>
                <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="fw-bold text-dark mb-0">📝 Atenciones internas</h5>
                    <Button className="btn-primary-custom" onClick={() => setModalAtencion(true)}>+ Nueva atención</Button>
                  </div>
                  <EstadoRecurso cargando={cargando.atenciones} error={erroresCarga.atenciones} reintentar={() => cargarSeccion('atenciones')} />
                  <Table responsive hover className="align-middle">
                    <thead><tr><th>Fecha</th><th>Mascota / cliente</th><th>Veterinario</th><th>Motivo</th><th>Estado</th><th>Costo</th><th>Acciones</th></tr></thead>
                    <tbody>
                      {atencionesInternas.map((atencion) => {
                        const pagoRegistrado = pagos.some((pago) =>
                          String(pago.atencionInterna?._id || pago.atencionInterna || '') === atencion.id
                        );
                        return (
                          <tr key={atencion.id}>
                            <td>{new Date(atencion.createdAt).toLocaleDateString('es-CO')}</td>
                            <td>{atencion.paciente}<div className="small text-muted">{atencion.dueno}</div></td>
                            <td>{atencion.veterinarioNombre}</td>
                            <td>{atencion.motivo}</td>
                            <td>{atencion.estadoEtiqueta}</td>
                            <td>${Number(atencion.costo).toLocaleString('es-CO')}</td>
                            <td className="d-flex gap-1">
                              {atencion.estado === 'PENDIENTE' && <Button size="sm" variant="outline-primary" disabled={atencionesActualizando[atencion.id]} onClick={() => cambiarEstadoAtencion(atencion, 'EN_ATENCION')}>Iniciar</Button>}
                              {atencion.estado === 'EN_ATENCION' && <Button size="sm" variant="outline-success" disabled={atencionesActualizando[atencion.id]} onClick={() => cambiarEstadoAtencion(atencion, 'ATENDIDA')}>Atendida</Button>}
                              {!pagoRegistrado && <Button size="sm" variant="outline-secondary" disabled={cargando.pagos || Boolean(erroresCarga.pagos)} onClick={() => registrarPago({ ...atencion, referencia: 'atencionInterna' })}>Registrar pago</Button>}
                            </td>
                          </tr>
                        );
                      })}
                      {!cargando.atenciones && !erroresCarga.atenciones && atencionesInternas.length === 0 && (
                        <tr><td colSpan="7" className="text-center text-muted py-3">No hay atenciones internas.</td></tr>
                      )}
                    </tbody>
                  </Table>
                </Card>
              </Col>
            </Row>
          </>
        )}
      </main>

      {/* 👈 MODAL PARA GESTIONAR PQRS */}
      {pqrsSeleccionada && (
        <Modal show={true} onHide={() => setPqrsSeleccionada(null)} centered size="lg">
          <Modal.Header closeButton>
            <Modal.Title>Gestionar PQRS: {pqrsSeleccionada.tipo}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Row className="mb-3">
              <Col md={6}><strong>Cliente:</strong> {pqrsSeleccionada.nombreCliente}</Col>
              <Col md={6}><strong>Fecha:</strong> {pqrsSeleccionada.fecha}</Col>
            </Row>
            <div className="mb-3 p-3 bg-light rounded-3">
              <strong>Asunto:</strong> {pqrsSeleccionada.asunto}<br/>
              <strong>Descripción:</strong> {pqrsSeleccionada.descripcion}
            </div>
            {esSolicitudHistoriaClinica(pqrsSeleccionada) && (
              <Form.Group className="mb-3">
                <Form.Label>Adjuntar historia clínica</Form.Label>
                {pqrsSeleccionada.mascotaHistoriaClinica?.id ? (
                  <Form.Control
                    value={`${pqrsSeleccionada.mascotaHistoriaClinica.nombre} - ${pqrsSeleccionada.mascotaHistoriaClinica.especie}`}
                    readOnly
                  />
                ) : (
                  <>
                    <Form.Select
                      value={formRespuesta.mascotaHistoriaClinica}
                      onChange={(e) => setFormRespuesta({
                        ...formRespuesta,
                        mascotaHistoriaClinica: e.target.value,
                      })}
                      disabled={cargandoMascotasHistoria || mascotasHistoriaClinica.length === 0}
                      required={formRespuesta.estado === 'Resuelto'}
                    >
                      <option value="">
                        {cargandoMascotasHistoria ? 'Cargando mascotas...' : 'Selecciona la mascota'}
                      </option>
                      {mascotasHistoriaClinica.map((mascota) => (
                        <option key={mascota._id} value={mascota._id}>
                          {mascota.nombre} - {mascota.especie}
                        </option>
                      ))}
                    </Form.Select>
                    {errorMascotasHistoria && (
                      <Form.Text className="text-danger">{errorMascotasHistoria}</Form.Text>
                    )}
                  </>
                )}
              </Form.Group>
            )}
            <Form.Group className="mb-3">
              <Form.Label>Estado</Form.Label>
              <Form.Select value={formRespuesta.estado} onChange={(e) => setFormRespuesta({...formRespuesta, estado: e.target.value})}>
                <option value="Pendiente">Pendiente</option>
                <option value="En proceso">En proceso</option>
                <option value="Resuelto">Resuelto</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Respuesta para el cliente</Form.Label>
              <Form.Control 
                as="textarea" 
                rows={4} 
                value={formRespuesta.respuesta} 
                onChange={(e) => setFormRespuesta({...formRespuesta, respuesta: e.target.value})}
                placeholder="Escribe aquí la respuesta o solución dada al cliente..."
                required={formRespuesta.estado === 'Resuelto'}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setPqrsSeleccionada(null)}>Cancelar</Button>
            <Button variant="primary" onClick={guardarGestionPqrs} disabled={guardandoPqrs}>
              {guardandoPqrs ? 'Guardando...' : 'Guardar Cambios'}
            </Button>
          </Modal.Footer>
        </Modal>
      )}

      <Modal show={modalCita} onHide={() => setModalCita(false)} centered size="lg">
        <Form onSubmit={guardarNuevaCita}>
          <Modal.Header closeButton>
            <Modal.Title>Nueva cita</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <EstadoRecurso cargando={cargando.catalogos} error={erroresCarga.catalogos} reintentar={() => cargarSeccion('catalogos')} />
            <Row className="g-3">
              <Col md={6}>
                <Form.Label>Cliente</Form.Label>
                <Form.Select required value={formCita.cliente} onChange={(e) => setFormCita((actual) => ({ ...actual, cliente: e.target.value, mascota: '' }))}>
                  <option value="">Selecciona un cliente</option>
                  {clientes.map((cliente) => (
                    <option key={cliente._id} value={cliente._id}>
                      {[cliente.usuario?.nombres, cliente.usuario?.apellidos].filter(Boolean).join(' ') || 'Cliente'}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>Mascota</Form.Label>
                <Form.Select required value={formCita.mascota} onChange={(e) => setFormCita((actual) => ({ ...actual, mascota: e.target.value }))} disabled={!formCita.cliente}>
                  <option value="">Selecciona una mascota</option>
                  {mascotas.filter((mascota) => String(mascota.cliente?._id) === String(formCita.cliente)).map((mascota) => (
                    <option key={mascota.id} value={mascota.id}>{mascota.nombre}</option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>Veterinario</Form.Label>
                <Form.Select required value={formCita.veterinario} onChange={(e) => setFormCita((actual) => ({ ...actual, veterinario: e.target.value, hora: '' }))}>
                  <option value="">Selecciona un veterinario</option>
                  {veterinarios.map((veterinario) => <option key={veterinario._id} value={veterinario._id}>{veterinario.correo ? `${veterinario.nombre} (${veterinario.correo})` : veterinario.nombre}</option>)}
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>Sede</Form.Label>
                <Form.Select required value={formCita.sede} onChange={(e) => setFormCita((actual) => ({ ...actual, sede: e.target.value, hora: '' }))}>
                  <option value="">Selecciona una sede</option>
                  {sedes.map((sede) => <option key={sede._id} value={sede._id}>{sede.nombre}</option>)}
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>Servicio</Form.Label>
                <Form.Select required value={formCita.servicio} onChange={(e) => setFormCita((actual) => ({ ...actual, servicio: e.target.value, hora: '' }))}>
                  <option value="">Selecciona un servicio</option>
                  {servicios.map((servicio) => <option key={servicio._id} value={servicio._id}>{servicio.nombre} · {Number(servicio.duracionMinutos) || 30} min</option>)}
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>Fecha</Form.Label>
                <Form.Control type="date" min={hoy} required value={formCita.fecha} onChange={(e) => setFormCita((actual) => ({ ...actual, fecha: e.target.value, hora: '' }))} />
              </Col>
              <Col md={6}>
                <Form.Label>Horario disponible</Form.Label>
                <Form.Select required value={formCita.hora} onChange={(e) => setFormCita((actual) => ({ ...actual, hora: e.target.value }))} disabled={cargandoHorarios || !formCita.veterinario || !formCita.sede || !formCita.servicio}>
                  <option value="">{cargandoHorarios ? 'Consultando horarios...' : 'Selecciona un horario'}</option>
                  {horarios.map((hora) => <option key={hora} value={hora}>{hora}</option>)}
                </Form.Select>
                {errorHorarios && <Form.Text className="text-danger">{errorHorarios}</Form.Text>}
                {!cargandoHorarios && !errorHorarios && horarios.length === 0 && formCita.veterinario && formCita.sede && formCita.servicio && (
                  <Form.Text className="text-muted">No hay horarios disponibles para esta fecha.</Form.Text>
                )}
              </Col>
              <Col xs={12}>
                <Form.Label>Observaciones</Form.Label>
                <Form.Control as="textarea" rows={2} maxLength={1000} value={formCita.observaciones} onChange={(e) => setFormCita((actual) => ({ ...actual, observaciones: e.target.value }))} />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setModalCita(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={guardandoCita || cargando.catalogos || Boolean(erroresCarga.catalogos)}>
              {guardandoCita ? 'Guardando...' : 'Crear cita'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={modalAtencion} onHide={() => setModalAtencion(false)} centered size="lg">
        <Form onSubmit={guardarConsultaRecepcion}>
          <Modal.Header closeButton><Modal.Title>Nueva atención interna</Modal.Title></Modal.Header>
          <Modal.Body>
            <Row className="g-3">
              <Col md={6}>
                <Form.Label>Mascota</Form.Label>
                <Form.Select required value={formAtencion.mascota} onChange={(e) => setFormAtencion((actual) => ({ ...actual, mascota: e.target.value }))}>
                  <option value="">Selecciona una mascota</option>
                  {mascotas.map((mascota) => <option key={mascota.id} value={mascota.id}>{mascota.nombre} · {mascota.tutor}</option>)}
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>Veterinario asignado</Form.Label>
                <Form.Select required value={formAtencion.veterinario} onChange={(e) => setFormAtencion((actual) => ({ ...actual, veterinario: e.target.value }))}>
                  <option value="">Selecciona un veterinario</option>
                  {veterinarios.map((veterinario) => <option key={veterinario._id} value={veterinario._id}>{veterinario.correo ? `${veterinario.nombre} (${veterinario.correo})` : veterinario.nombre}</option>)}
                </Form.Select>
              </Col>
              <Col md={8}>
                <Form.Label>Motivo</Form.Label>
                <Form.Control required maxLength={500} value={formAtencion.motivo} onChange={(e) => setFormAtencion((actual) => ({ ...actual, motivo: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label>Costo</Form.Label>
                <Form.Control required type="number" min="0" step="0.01" value={formAtencion.costo} onChange={(e) => setFormAtencion((actual) => ({ ...actual, costo: e.target.value }))} />
              </Col>
              <Col xs={12}>
                <Form.Label>Diagnóstico</Form.Label>
                <Form.Control as="textarea" rows={2} maxLength={5000} value={formAtencion.diagnostico} onChange={(e) => setFormAtencion((actual) => ({ ...actual, diagnostico: e.target.value }))} />
              </Col>
              <Col xs={12}>
                <Form.Label>Notas</Form.Label>
                <Form.Control as="textarea" rows={2} maxLength={5000} value={formAtencion.notas} onChange={(e) => setFormAtencion((actual) => ({ ...actual, notas: e.target.value }))} />
              </Col>
            </Row>
            {(erroresCarga.mascotas || erroresCarga.catalogos) && (
              <div className="text-danger small mt-3">{erroresCarga.mascotas || erroresCarga.catalogos}</div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setModalAtencion(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={guardandoAtencion || cargando.mascotas || cargando.catalogos}>
              {guardandoAtencion ? 'Guardando...' : 'Registrar atención'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={Boolean(facturaSeleccionada)} onHide={() => setFacturaSeleccionada(null)} centered>
        <div id="factura-print">
          <Modal.Header closeButton><Modal.Title>Comprobante de pago</Modal.Title></Modal.Header>
          <Modal.Body>
            <h5 className="fw-bold">{facturaSeleccionada?.numeroFactura}</h5>
            <p className="mb-1">Fecha: {facturaSeleccionada?.fecha ? new Date(facturaSeleccionada.fecha).toLocaleString('es-CO') : '—'}</p>
            <p className="mb-1">Paciente: {mapearPagoRecepcion(facturaSeleccionada || {}).paciente}</p>
            <p className="mb-1">Método: {facturaSeleccionada?.metodo}</p>
            <p className="fw-bold fs-5">Total: ${Number(facturaSeleccionada?.monto || 0).toLocaleString('es-CO')}</p>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setFacturaSeleccionada(null)}>Cerrar</Button>
            <Button variant="primary" onClick={() => window.print()}>Imprimir comprobante</Button>
          </Modal.Footer>
        </div>
      </Modal>
    </div>
  );
};