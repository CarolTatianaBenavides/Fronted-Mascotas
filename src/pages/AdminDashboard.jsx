import { useEffect, useState } from 'react';
import { Alert, Row, Col, Card, Table, Button, Badge, Form, Modal, InputGroup, Spinner } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { SedesSection } from './SedesSection';
import './AdminDashboard.css';
import Swal from 'sweetalert2';
import { clearAuthSession } from '../services/api';
import { productosApi } from '../services/productos.services';
import { categoriasApi } from '../services/categorias.services';
import { usuariosApi } from '../services/usuarios.services';
import { citasApi } from '../services/citas.services';
import { mascotasApi } from '../services/mascotas.services';
import { consultasApi } from '../services/consultas.services';
import { tratamientosApi } from '../services/tratamientos.services';
import { esSolicitudHistoriaClinica, pqrsApi } from '../services/pqrs.services';
import { listarTodasLasPaginas } from '../services/paginacion.services';

const PRODUCTO_VACIO = {
  codigo: '',
  nombre: '',
  unidad: '',
  categoriaId: '',
  precio: '',
  stock: '0',
  stockMinimo: '0',
};

const ROLES_PERSONAL = [
  { value: 'ADMINISTRADOR', label: 'Administrador' },
  { value: 'VETERINARIO', label: 'Veterinario' },
  { value: 'RECEPCIONISTA', label: 'Recepción' },
];

const USUARIO_VACIO = {
  nombres: '',
  apellidos: '',
  tipoDocumento: 'CC',
  documento: '',
  correo: '',
  telefono: '',
  password: '',
  rol: 'RECEPCIONISTA',
  cargo: '',
  tarjetaProfesional: '',
  turno: 'ROTATIVO',
};

const obtenerNombreUsuario = (usuario) =>
  [usuario.nombres, usuario.apellidos].filter(Boolean).join(' ').trim();

const obtenerEtiquetaRol = (rol) =>
  ROLES_PERSONAL.find((item) => item.value === rol)?.label || rol;

const ETIQUETAS_ESTADO_CITA = {
  PROGRAMADA: 'Pendiente',
  CONFIRMADA: 'Confirmada',
  CANCELADA: 'Cancelada',
  ATENDIDA: 'Atendida',
  NO_ASISTIO: 'No asistió',
};

const mapearCitaAgenda = (cita) => {
  const fechaInicio = new Date(cita.fechaInicio);
  const fechaValida = !Number.isNaN(fechaInicio.getTime());
  const usuarioVeterinario = cita.empleado?.usuario || {};
  const nombreVeterinario = [
    usuarioVeterinario.nombres,
    usuarioVeterinario.apellidos,
  ].filter(Boolean).join(' ').trim();

  return {
    id: String(cita._id),
    fechaInicio: fechaValida ? fechaInicio : null,
    fecha: fechaValida
      ? fechaInicio.toLocaleDateString('es-CO')
      : '—',
    hora: fechaValida
      ? fechaInicio.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
      : '—',
    paciente: cita.mascota?.nombre || '—',
    vet: nombreVeterinario || '—',
    servicio: cita.servicio?.nombre || '—',
    estado: cita.estado || '',
    estadoEtiqueta: ETIQUETAS_ESTADO_CITA[cita.estado] || cita.estado || '—',
    creadaEn: cita.createdAt ? new Date(cita.createdAt).getTime() : 0,
  };
};

const obtenerColorEstadoCita = (estado) => {
  if (estado === 'CONFIRMADA' || estado === 'ATENDIDA') return 'success';
  if (estado === 'CANCELADA') return 'danger';
  if (estado === 'NO_ASISTIO') return 'secondary';
  return 'warning';
};

const mapearProducto = (producto, categorias) => {
  const categoriaRelacionada = producto.categoria && typeof producto.categoria === 'object'
    ? producto.categoria
    : null;
  const categoriaId = typeof producto.categoria === 'string'
    ? producto.categoria
    : categoriaRelacionada?._id || '';
  const categoria = categorias.find((item) => String(item._id) === String(categoriaId))
    || categoriaRelacionada;
  const stock = Number(producto.stockActual ?? 0);
  const stockMinimo = Number(producto.stockMinimo ?? 0);

  return {
    id: producto._id,
    codigo: producto.codigo || '',
    nombre: producto.nombre || '',
    unidad: producto.unidad || '',
    categoriaId,
    categoria: categoria?.nombre || 'Categoría no disponible',
    precio: Number(producto.precioVenta ?? 0),
    stock,
    stockMinimo,
    bajoStock: typeof producto.bajoStock === 'boolean'
      ? producto.bajoStock
      : stock <= stockMinimo,
  };
};

const fechaLocal = (valor) => {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime())
    ? '—'
    : `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
};

const mapearTratamientoAdmin = (tratamiento) => ({
  id: String(tratamiento._id || tratamiento.id || ''),
  paciente: tratamiento.mascota?.nombre || '—',
  dueno: [
    tratamiento.cliente?.usuario?.nombres,
    tratamiento.cliente?.usuario?.apellidos,
  ].filter(Boolean).join(' ').trim() || '—',
  tratamiento: tratamiento.nombre || '—',
  dosis: [tratamiento.dosis, tratamiento.frecuencia, tratamiento.duracionDias && `${tratamiento.duracionDias} días`]
    .filter(Boolean).join(' / ') || '—',
  vet: [
    tratamiento.veterinario?.usuario?.nombres,
    tratamiento.veterinario?.usuario?.apellidos,
  ].filter(Boolean).join(' ').trim() || '—',
  estado: tratamiento.estado || '—',
});

const mapearPqrsAdmin = (solicitud) => ({
  ...solicitud,
  id: String(solicitud._id || solicitud.id || ''),
  fecha: fechaLocal(solicitud.fecha),
});

const mapearConsultaAdmin = (consulta) => ({
  id: String(consulta._id || consulta.id || ''),
  fecha: fechaLocal(consulta.fecha),
  paciente: consulta.mascota?.nombre || '—',
  cliente: [
    consulta.cliente?.usuario?.nombres,
    consulta.cliente?.usuario?.apellidos,
  ].filter(Boolean).join(' ').trim() || '—',
  veterinario: [
    consulta.veterinario?.usuario?.nombres,
    consulta.veterinario?.usuario?.apellidos,
  ].filter(Boolean).join(' ').trim() || '—',
  servicio: consulta.cita?.servicio?.nombre || consulta.cita?.observaciones || 'Consulta general',
  peso: consulta.peso,
  temperatura: consulta.temperatura,
  diagnostico: consulta.diagnostico || '—',
  tratamiento: consulta.tratamiento || '—',
  observaciones: consulta.observaciones || '',
  medicamentos: consulta.medicamentos || [],
  proximoControl: consulta.proximoControl ? fechaLocal(consulta.proximoControl) : '—',
});

export const AdminDashboard = () => {
  const navigate = useNavigate();

  // Vite: construye las rutas respetando la configuración base del proyecto.
  const publicAsset = (nombre) => `${import.meta.env.BASE_URL}${nombre}`;
  const [seccionActiva, setSeccionActiva] = useState('dashboard');
  const [usuarioActual] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('usuario') || '{}') || {};
    } catch {
      return {};
    }
  });
  const nombreAdministrador = [
    usuarioActual.nombres,
    usuarioActual.apellidos,
  ].filter(Boolean).join(' ').trim()
    || usuarioActual.name
    || usuarioActual.nombre
    || usuarioActual.correo
    || usuarioActual.email
    || 'Administrador';
  const inicialesAdministrador = nombreAdministrador
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join('')
    .toUpperCase();

  // --- CALENDARIO FUNCIONAL ---
  const [mesCalendario, setMesCalendario] = useState(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });
  const [fechaSeleccionada, setFechaSeleccionada] = useState(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  });

  const diasDelMes = new Date(
    mesCalendario.getFullYear(),
    mesCalendario.getMonth() + 1,
    0
  ).getDate();
  // La semana comienza en lunes.
  const espaciosIniciales = (new Date(
    mesCalendario.getFullYear(),
    mesCalendario.getMonth(),
    1
  ).getDay() + 6) % 7;

  const cambiarMes = (cantidad) => {
    setMesCalendario((mesActual) =>
      new Date(mesActual.getFullYear(), mesActual.getMonth() + cantidad, 1)
    );
  };

  const esMismaFecha = (fechaA, fechaB) =>
    fechaA.getFullYear() === fechaB.getFullYear() &&
    fechaA.getMonth() === fechaB.getMonth() &&
    fechaA.getDate() === fechaB.getDate();

  const fechaHoy = new Date();
  const nombreMes = mesCalendario.toLocaleDateString('es-CO', {
    month: 'long',
    year: 'numeric'
  });

  // --- ESTADOS DE INVENTARIO ---
  const [busquedaInventario, setBusquedaInventario] = useState('');
  const [showModalProducto, setShowModalProducto] = useState(false);
  const [productoEditar, setProductoEditar] = useState(null);
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargandoInventario, setCargandoInventario] = useState(true);
  const [errorInventario, setErrorInventario] = useState('');
  const [reintentoInventario, setReintentoInventario] = useState(0);
  const [guardandoProducto, setGuardandoProducto] = useState(false);
  const [productoEliminandoId, setProductoEliminandoId] = useState(null);
  const [showModalCategoria, setShowModalCategoria] = useState(false);
  const [nombreCategoria, setNombreCategoria] = useState('');
  const [guardandoCategoria, setGuardandoCategoria] = useState(false);
  const [formProducto, setFormProducto] = useState({ ...PRODUCTO_VACIO });
  const [usuarios, setUsuarios] = useState([]);
  const [cargandoUsuarios, setCargandoUsuarios] = useState(true);
  const [errorUsuarios, setErrorUsuarios] = useState('');
  const [reintentoUsuarios, setReintentoUsuarios] = useState(0);
  const [showModalUsuario, setShowModalUsuario] = useState(false);
  const [usuarioEditar, setUsuarioEditar] = useState(null);
  const [formUsuario, setFormUsuario] = useState({ ...USUARIO_VACIO });
  const [guardandoUsuario, setGuardandoUsuario] = useState(false);
  const [usuarioActualizandoId, setUsuarioActualizandoId] = useState(null);
  const [agendaVeterinarios, setAgendaVeterinarios] = useState([]);
  const [cargandoAgenda, setCargandoAgenda] = useState(true);
  const [errorAgenda, setErrorAgenda] = useState('');
  const [reintentoAgenda, setReintentoAgenda] = useState(0);
  const [tratamientos, setTratamientos] = useState([]);
  const [pqrs, setPqrs] = useState([]);
  const [cargandoClinica, setCargandoClinica] = useState(true);
  const [errorClinica, setErrorClinica] = useState('');
  const [reintentoClinica, setReintentoClinica] = useState(0);
  const [consultasClinicas, setConsultasClinicas] = useState([]);
  const [mascotasAtendidas30Dias, setMascotasAtendidas30Dias] = useState(0);
  const [pqrsActualizandoId, setPqrsActualizandoId] = useState(null);

  useEffect(() => {
    let componenteActivo = true;

    Promise.all([productosApi.list(), categoriasApi.list()])
      .then(([respuestaProductos, respuestaCategorias]) => {
        const listaProductos = respuestaProductos.data?.data;
        const listaCategorias = respuestaCategorias.data?.data;

        if (!Array.isArray(listaProductos) || !Array.isArray(listaCategorias)) {
          throw new Error('El servidor devolvió un formato inesperado para el inventario.');
        }

        if (!componenteActivo) return;

        setCategorias(listaCategorias);
        setProductos(listaProductos.map((producto) => mapearProducto(producto, listaCategorias)));
        setErrorInventario('');
      })
      .catch((error) => {
        if (componenteActivo) {
          setErrorInventario(error.message || 'No se pudo cargar el inventario.');
        }
      })
      .finally(() => {
        if (componenteActivo) setCargandoInventario(false);
      });

    return () => {
      componenteActivo = false;
    };
  }, [reintentoInventario]);

  useEffect(() => {
    let componenteActivo = true;

    const cargarAgenda = async () => {
      try {
        const respuestaInicial = await citasApi.list({ pagina: 1, limite: 100 });
        const primeraPagina = respuestaInicial.data?.data;
        if (!Array.isArray(primeraPagina?.citas)) {
          throw new Error('El servidor devolvió un formato inesperado para las citas.');
        }

        const totalPaginas = Number(primeraPagina.totalPaginas);
        if (!Number.isInteger(totalPaginas) || totalPaginas < 0) {
          throw new Error('El servidor devolvió una paginación inválida para las citas.');
        }

        const paginasRestantes = Array.from(
          { length: Math.max(totalPaginas - 1, 0) },
          (_, indice) => indice + 2
        );
        const respuestasRestantes = await Promise.all(
          paginasRestantes.map((pagina) => citasApi.list({ pagina, limite: 100 }))
        );
        const citasRestantes = respuestasRestantes.flatMap((respuesta) => {
          const citasPagina = respuesta.data?.data?.citas;
          if (!Array.isArray(citasPagina)) {
            throw new Error('El servidor devolvió un formato inesperado para las citas.');
          }
          return citasPagina;
        });

        if (!componenteActivo) return;

        setAgendaVeterinarios(
          [...primeraPagina.citas, ...citasRestantes].map(mapearCitaAgenda)
        );
        setErrorAgenda('');
      } catch (error) {
        if (componenteActivo) {
          setErrorAgenda(error.message || 'No se pudo cargar la agenda.');
        }
      } finally {
        if (componenteActivo) setCargandoAgenda(false);
      }
    };

    cargarAgenda();

    return () => {
      componenteActivo = false;
    };
  }, [reintentoAgenda]);

  useEffect(() => {
    let componenteActivo = true;

    const cargarUsuarios = async () => {
      try {
        const usuariosPorRol = await Promise.all(ROLES_PERSONAL.map(async ({ value }) => {
          const usuariosDelRol = [];
          let pagina = 1;
          let totalPaginas = 1;

          while (pagina <= totalPaginas) {
            const respuesta = await usuariosApi.list({
              page: pagina,
              limit: 100,
              status: 'all',
              rol: value,
            });
            const resultado = respuesta.data?.data;

            if (!Array.isArray(resultado?.users)) {
              throw new Error('El servidor devolvió un formato inesperado para los usuarios.');
            }

            totalPaginas = Number(resultado.totalPages);
            if (!Number.isInteger(totalPaginas) || totalPaginas < 0) {
              throw new Error('El servidor devolvió una paginación inválida para los usuarios.');
            }

            usuariosDelRol.push(...resultado.users);
            pagina += 1;
          }

          return usuariosDelRol;
        }));

        if (!componenteActivo) return;

        setUsuarios(usuariosPorRol.flat());
        setErrorUsuarios('');
      } catch (error) {
        if (componenteActivo) {
          setErrorUsuarios(error.message || 'No se pudieron cargar los usuarios del personal.');
        }
      } finally {
        if (componenteActivo) setCargandoUsuarios(false);
      }
    };

    cargarUsuarios();

    return () => {
      componenteActivo = false;
    };
  }, [reintentoUsuarios]);

  useEffect(() => {
    let componenteActivo = true;

    const cargarDatosClinicos = async () => {
      try {
        const [tratamientosBackend, pqrsBackend, consultasBackend] = await Promise.all([
          listarTodasLasPaginas(tratamientosApi.list, 'tratamientos'),
          listarTodasLasPaginas(pqrsApi.list, 'solicitudes'),
          listarTodasLasPaginas(consultasApi.list, 'consultas'),
        ]);
        if (!componenteActivo) return;
        setTratamientos(tratamientosBackend.map(mapearTratamientoAdmin));
        setPqrs(pqrsBackend.map(mapearPqrsAdmin));
        setConsultasClinicas(consultasBackend.map(mapearConsultaAdmin));
        const ahora = Date.now();
        const inicioPeriodo = ahora - 30 * 24 * 60 * 60 * 1000;
        const mascotasAtendidas = new Set(
          consultasBackend
            .filter((consulta) => {
              const fecha = new Date(consulta.fecha).getTime();
              return Number.isFinite(fecha) && fecha >= inicioPeriodo && fecha <= ahora;
            })
            .map((consulta) => String(consulta.mascota?._id || consulta.mascota || ''))
            .filter(Boolean)
        );
        setMascotasAtendidas30Dias(mascotasAtendidas.size);
        setErrorClinica('');
      } catch (error) {
        if (componenteActivo) {
          setErrorClinica(error.message || 'No se pudieron cargar consultas, tratamientos y PQRS.');
        }
      } finally {
        if (componenteActivo) setCargandoClinica(false);
      }
    };

    cargarDatosClinicos();
    return () => {
      componenteActivo = false;
    };
  }, [reintentoClinica]);

  // --- ESTADOS DE USUARIOS ---
  const [busquedaUsuario, setBusquedaUsuario] = useState('');

  const responderPqrs = async (solicitud) => {
    const resultado = await Swal.fire({
      title: 'Responder PQRS',
      text: `${solicitud.nombreCliente} · ${solicitud.asunto}`,
      input: 'textarea',
      inputLabel: 'Respuesta',
      inputPlaceholder: 'Escribe la respuesta para el cliente...',
      inputAttributes: { maxlength: 5000 },
      showCancelButton: true,
      confirmButtonText: 'Enviar respuesta y resolver',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2874c8',
      cancelButtonColor: '#6c757d',
      inputValidator: (valor) => {
        if (!valor?.trim()) return 'Escribe una respuesta antes de continuar.';
        if (valor.trim().length > 5000) return 'La respuesta no puede exceder 5000 caracteres.';
        return undefined;
      },
    });

    if (!resultado.isConfirmed) return;

    let mascotaHistoriaClinica = solicitud.mascotaHistoriaClinica?.id || '';
    if (esSolicitudHistoriaClinica(solicitud) && !mascotaHistoriaClinica) {
      try {
        const mascotasCliente = await listarTodasLasPaginas(
          (params) => mascotasApi.list({ ...params, cliente: solicitud.clienteId }),
          'mascotas'
        );
        if (mascotasCliente.length === 0) {
          throw new Error('El cliente no tiene mascotas disponibles para adjuntar su historia clínica.');
        }

        const opcionesMascotas = Object.fromEntries(
          mascotasCliente.map((mascota) => [String(mascota._id), `${mascota.nombre} - ${mascota.especie}`])
        );
        const seleccionMascota = await Swal.fire({
          title: 'Seleccionar mascota',
          text: 'La solicitud pide una historia clínica. Elige la mascota para adjuntarla.',
          input: 'select',
          inputOptions: opcionesMascotas,
          inputPlaceholder: 'Selecciona una mascota',
          inputValue: mascotasCliente.length === 1 ? String(mascotasCliente[0]._id) : '',
          showCancelButton: true,
          confirmButtonText: 'Continuar',
          cancelButtonText: 'Cancelar',
          confirmButtonColor: '#2874c8',
          cancelButtonColor: '#6c757d',
          inputValidator: (valor) => valor ? undefined : 'Selecciona la mascota solicitada.',
        });
        if (!seleccionMascota.isConfirmed) return;
        mascotaHistoriaClinica = seleccionMascota.value;
      } catch (error) {
        await Swal.fire({
          icon: 'error',
          title: 'No se pudo adjuntar la historia clínica',
          text: error.message || 'No fue posible consultar las mascotas del cliente.',
          confirmButtonColor: '#dc3545',
        });
        return;
      }
    }

    setPqrsActualizandoId(solicitud.id);
    try {
      const respuesta = await pqrsApi.update(solicitud.id, {
        estado: 'Resuelto',
        respuesta: resultado.value.trim(),
        ...(mascotaHistoriaClinica ? { mascotaHistoriaClinica } : {}),
      });
      const pqrsActualizada = respuesta.data?.data;
      if (pqrsActualizada?.id !== solicitud.id || pqrsActualizada.estado !== 'Resuelto') {
        throw new Error(respuesta.data?.msg || 'El servidor no confirmó la respuesta de la PQRS.');
      }

      setPqrs((actuales) => actuales.map((actual) =>
        actual.id === solicitud.id ? mapearPqrsAdmin(pqrsActualizada) : actual
      ));
      await Swal.fire({
        icon: 'success',
        title: 'PQRS resuelta',
        text: 'La respuesta quedó registrada para el cliente.',
        confirmButtonColor: '#2874c8',
      });
    } catch (error) {
      await Swal.fire({
        icon: 'error',
        title: 'No se pudo responder la PQRS',
        text: error.message || 'Inténtalo de nuevo.',
        confirmButtonColor: '#dc3545',
      });
    } finally {
      setPqrsActualizandoId(null);
    }
  };

  // Funciones Inventario
  const abrirModalCrearProducto = () => {
    setProductoEditar(null);
    setFormProducto({ ...PRODUCTO_VACIO });
    setShowModalProducto(true);
  };

  const abrirModalEditarProducto = (prod) => {
    setProductoEditar(prod);
    setFormProducto({
      codigo: prod.codigo,
      nombre: prod.nombre,
      unidad: prod.unidad,
      categoriaId: prod.categoriaId,
      precio: String(prod.precio),
      stock: String(prod.stock),
      stockMinimo: String(prod.stockMinimo),
    });
    setShowModalProducto(true);
  };

  const guardarProducto = async (e) => {
    e.preventDefault();
    setGuardandoProducto(true);

    const datosProducto = {
      codigo: formProducto.codigo.trim(),
      nombre: formProducto.nombre.trim(),
      unidad: formProducto.unidad.trim(),
      categoria: formProducto.categoriaId,
      precioVenta: Number(formProducto.precio),
      stockActual: Number(formProducto.stock),
      stockMinimo: Number(formProducto.stockMinimo),
    };

    try {
      const respuesta = productoEditar
        ? await productosApi.update(productoEditar.id, datosProducto)
        : await productosApi.create(datosProducto);
      const productoGuardado = respuesta.data?.data;

      if (!productoGuardado?._id) {
        const errores = respuesta.data?.errors
          ? Object.values(respuesta.data.errors).join(' ')
          : '';
        throw new Error(errores || respuesta.data?.msg || 'El servidor no confirmó el producto guardado.');
      }

      const productoMapeado = mapearProducto(productoGuardado, categorias);
      setProductos((actuales) => productoEditar
        ? actuales.map((producto) => producto.id === productoEditar.id ? productoMapeado : producto)
        : [productoMapeado, ...actuales]);
      setShowModalProducto(false);
      await Swal.fire({
        icon: 'success',
        title: productoEditar ? 'Producto actualizado' : 'Producto registrado',
        confirmButtonColor: '#2874c8',
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (error) {
      await Swal.fire({
        icon: 'error',
        title: 'No se pudo guardar el producto',
        text: error.message || 'Inténtalo de nuevo.',
        confirmButtonColor: '#dc3545',
      });
    } finally {
      setGuardandoProducto(false);
    }
  };

  const eliminarProducto = async (id) => {
    const confirmacion = await Swal.fire({
      title: '¿Eliminar producto?',
      text: 'Esta acción quitará el producto del inventario.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      reverseButtons: true,
    });

    if (!confirmacion.isConfirmed) return;

    setProductoEliminandoId(id);
    try {
      const respuesta = await productosApi.remove(id);
      if (!respuesta.data?.data) {
        throw new Error(respuesta.data?.msg || 'El servidor no confirmó la eliminación.');
      }

      setProductos((actuales) => actuales.filter((producto) => producto.id !== id));
      await Swal.fire({
        title: 'Producto eliminado',
        icon: 'success',
        confirmButtonColor: '#2874c8',
        timer: 1300,
        showConfirmButton: false,
      });
    } catch (error) {
      await Swal.fire({
        icon: 'error',
        title: 'No se pudo eliminar el producto',
        text: error.message || 'Inténtalo de nuevo.',
        confirmButtonColor: '#dc3545',
      });
    } finally {
      setProductoEliminandoId(null);
    }
  };

  const guardarCategoria = async (e) => {
    e.preventDefault();
    setGuardandoCategoria(true);

    try {
      const respuesta = await categoriasApi.create({ nombre: nombreCategoria.trim() });
      const categoriaGuardada = respuesta.data?.data;
      if (!categoriaGuardada?._id || !categoriaGuardada?.nombre) {
        throw new Error(respuesta.data?.msg || 'El servidor no confirmó la categoría guardada.');
      }

      setCategorias((actuales) => [...actuales, categoriaGuardada]
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
      setFormProducto((actual) => ({ ...actual, categoriaId: categoriaGuardada._id }));
      setNombreCategoria('');
      setShowModalCategoria(false);
      await Swal.fire({
        icon: 'success',
        title: 'Categoría registrada',
        confirmButtonColor: '#2874c8',
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (error) {
      await Swal.fire({
        icon: 'error',
        title: 'No se pudo guardar la categoría',
        text: error.message || 'Inténtalo de nuevo.',
        confirmButtonColor: '#dc3545',
      });
    } finally {
      setGuardandoCategoria(false);
    }
  };

  const abrirModalCrearUsuario = () => {
    setUsuarioEditar(null);
    setFormUsuario({ ...USUARIO_VACIO });
    setShowModalUsuario(true);
  };

  const abrirModalEditarUsuario = (usuario) => {
    setUsuarioEditar(usuario);
    setFormUsuario({
      ...USUARIO_VACIO,
      nombres: usuario.nombres || '',
      apellidos: usuario.apellidos || '',
      tipoDocumento: usuario.tipoDocumento || 'CC',
      documento: usuario.documento || '',
      correo: usuario.correo || '',
      telefono: usuario.telefono || '',
      rol: usuario.rol,
      cargo: usuario.empleado?.cargo || '',
      tarjetaProfesional: usuario.empleado?.tarjetaProfesional || '',
      turno: usuario.empleado?.turno || 'ROTATIVO',
    });
    setShowModalUsuario(true);
  };

  const guardarUsuario = async (e) => {
    e.preventDefault();
    setGuardandoUsuario(true);

    const datosUsuario = {
      nombres: formUsuario.nombres.trim(),
      apellidos: formUsuario.apellidos.trim(),
      tipoDocumento: formUsuario.tipoDocumento,
      documento: formUsuario.documento.trim(),
      correo: formUsuario.correo.trim().toLowerCase(),
      telefono: formUsuario.telefono.trim(),
      rol: usuarioEditar?.rol || formUsuario.rol,
      cargo: formUsuario.cargo.trim(),
    };

    if (formUsuario.rol === 'VETERINARIO') {
      datosUsuario.tarjetaProfesional = formUsuario.tarjetaProfesional.trim();
    }
    if (formUsuario.rol === 'RECEPCIONISTA') {
      datosUsuario.turno = formUsuario.turno;
    }
    if (!usuarioEditar) {
      datosUsuario.password = formUsuario.password;
    }

    try {
      const respuesta = usuarioEditar
        ? await usuariosApi.update(usuarioEditar._id, datosUsuario)
        : await usuariosApi.create(datosUsuario);
      if (!respuesta.data?.data?._id) {
        throw new Error(respuesta.data?.msg || 'El servidor no confirmó el usuario guardado.');
      }

      setShowModalUsuario(false);
      setCargandoUsuarios(true);
      setReintentoUsuarios((actual) => actual + 1);
      await Swal.fire({
        icon: 'success',
        title: usuarioEditar ? 'Usuario actualizado' : 'Usuario registrado',
        confirmButtonColor: '#2874c8',
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (error) {
      await Swal.fire({
        icon: 'error',
        title: 'No se pudo guardar el usuario',
        text: error.message || 'Verifica los datos e inténtalo de nuevo.',
        confirmButtonColor: '#dc3545',
      });
    } finally {
      setGuardandoUsuario(false);
    }
  };

  const cambiarEstadoUsuario = async (usuario) => {
    const nuevoEstado = !usuario.activo;
    const confirmacion = await Swal.fire({
      title: nuevoEstado ? '¿Activar usuario?' : '¿Inactivar usuario?',
      text: nuevoEstado
        ? 'El usuario podrá volver a iniciar sesión.'
        : 'El usuario ya no podrá iniciar sesión mientras esté inactivo.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: nuevoEstado ? 'Sí, activar' : 'Sí, inactivar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: nuevoEstado ? '#198754' : '#dc3545',
      cancelButtonColor: '#6c757d',
      reverseButtons: true,
    });

    if (!confirmacion.isConfirmed) return;

    setUsuarioActualizandoId(usuario._id);
    try {
      const respuesta = await usuariosApi.update(usuario._id, { activo: nuevoEstado });
      if (!respuesta.data?.data?._id) {
        throw new Error(respuesta.data?.msg || 'El servidor no confirmó el cambio de estado.');
      }

      setUsuarios((actuales) => actuales.map((actual) =>
        actual._id === usuario._id ? respuesta.data.data : actual
      ));
      await Swal.fire({
        icon: 'success',
        title: nuevoEstado ? 'Usuario activado' : 'Usuario inactivado',
        confirmButtonColor: '#2874c8',
        timer: 1300,
        showConfirmButton: false,
      });
    } catch (error) {
      await Swal.fire({
        icon: 'error',
        title: 'No se pudo actualizar el estado',
        text: error.message || 'Inténtalo de nuevo.',
        confirmButtonColor: '#dc3545',
      });
    } finally {
      setUsuarioActualizandoId(null);
    }
  };

  const reintentarCargaUsuarios = () => {
    setErrorUsuarios('');
    setCargandoUsuarios(true);
    setReintentoUsuarios((actual) => actual + 1);
  };

  const reintentarCargaInventario = () => {
    setErrorInventario('');
    setCargandoInventario(true);
    setReintentoInventario((actual) => actual + 1);
  };

  const confirmarCerrarSesion = async () => {
    const confirmacion = await Swal.fire({
      title: '¿Cerrar sesión?',
      text: '¿Estás seguro de que deseas salir del sistema?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, salir',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      reverseButtons: true,
    });

    if (!confirmacion.isConfirmed) return;

    clearAuthSession();
    navigate('/', { replace: true });
  };

  const productosFiltrados = productos.filter(p =>
    p.nombre.toLowerCase().includes(busquedaInventario.toLowerCase()) ||
    p.categoria.toLowerCase().includes(busquedaInventario.toLowerCase())
  );

  const usuariosFiltrados = usuarios.filter(u =>
    obtenerNombreUsuario(u).toLowerCase().includes(busquedaUsuario.toLowerCase()) ||
    (u.correo || '').toLowerCase().includes(busquedaUsuario.toLowerCase()) ||
    obtenerEtiquetaRol(u.rol).toLowerCase().includes(busquedaUsuario.toLowerCase())
  );
  const citasDeHoy = agendaVeterinarios.filter((cita) =>
    cita.fechaInicio && esMismaFecha(cita.fechaInicio, fechaHoy)
  ).length;
  const ultimasCitas = [...agendaVeterinarios]
    .sort((a, b) => b.creadaEn - a.creadaEn)
    .slice(0, 3);

  const reintentarCargaAgenda = () => {
    setErrorAgenda('');
    setCargandoAgenda(true);
    setReintentoAgenda((actual) => actual + 1);
  };

  const reintentarCargaClinica = () => {
    setErrorClinica('');
    setCargandoClinica(true);
    setReintentoClinica((actual) => actual + 1);
  };

  return (
    <div className="admin-dashboard-page d-flex min-vh-100">
      
      {/* 1. BARRA LATERAL (SIDEBAR ANCHO CON DIVISORES) */}
      <div
        className="admin-sidebar p-3 d-flex flex-column justify-content-between"
      >
        <div>
          {/* LOGO SUPERIOR */}
          <div className="admin-brand text-center mb-3 pb-3 border-bottom">
            <img
              src={publicAsset('Logo.jpeg')}
              alt="Zoolomascotas MX Logo"
              className="admin-brand-logo"
              onClick={() => setSeccionActiva('dashboard')}
              onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.style.display = 'none'; }}
            />
          </div>

          {/* MENÚ CON LÍNEAS DIVISORAS */}
          <div className="admin-nav-menu d-flex flex-column">
            {[
              { key: 'dashboard', label: 'Dashboard', icon: '🐾' },
              { key: 'agenda', label: 'Mi agenda', icon: '📅' },
              { key: 'consultas', label: 'Consultas clínicas', icon: '🩺' },
              { key: 'tratamientos', label: 'Tratamientos', icon: '💉' },
              { key: 'usuarios', label: 'Gestión de usuarios', icon: '👥' },
              { key: 'inventario', label: 'Gestión Inventario', icon: '📦' },
              { key: 'sedes', label: 'Sedes', icon: '📍' },
              { key: 'pqrs', label: 'PQRS', icon: '❗' }
            ].map((item) => (
              <div key={item.key} className="border-bottom border-primary border-opacity-10 py-1">
                <Button
                  variant="transparent"
                  className={`admin-nav-button w-100 text-start rounded-3 py-2 px-3 fw-bold small d-flex align-items-center gap-3 border-0 ${
                    seccionActiva === item.key ? 'bg-white text-primary shadow-sm' : 'text-secondary'
                  }`}
                  onClick={() => setSeccionActiva(item.key)}
                  style={{ fontSize: '13.5px' }}
                >
                  <span className="fs-6">{item.icon}</span>
                  <span>{item.label}</span>
                </Button>
              </div>
            ))}

            <div className="pt-2">
              <Button
                variant="transparent"
                className="admin-nav-button admin-logout w-100 text-start rounded-3 py-2 px-3 fw-bold small d-flex align-items-center gap-3 border-0"
                onClick={confirmarCerrarSesion}
              >
                <span>🚪</span>
                <span>Cerrar Sesión</span>
              </Button>
            </div>
          </div>
        </div>

        {/* CALENDARIO FUNCIONAL */}
        <Card className="admin-calendar border-0 shadow-sm rounded-4 p-3 bg-white text-center mt-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <Button
              variant="light"
              size="sm"
              className="rounded-circle px-2 py-1"
              aria-label="Mes anterior"
              onClick={() => cambiarMes(-1)}
            >
              ‹
            </Button>
            <div className="fw-bold text-primary small text-capitalize">
              {nombreMes}
            </div>
            <Button
              variant="light"
              size="sm"
              className="rounded-circle px-2 py-1"
              aria-label="Mes siguiente"
              onClick={() => cambiarMes(1)}
            >
              ›
            </Button>
          </div>

          <div
            className="d-grid mb-1 fw-bold text-muted"
            style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', fontSize: '11px' }}
          >
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((dia, indice) => (
              <span key={`${dia}-${indice}`} className="py-1">{dia}</span>
            ))}
          </div>

          <div
            className="d-grid gap-1"
            style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}
          >
            {Array.from({ length: espaciosIniciales }, (_, indice) => (
              <span key={`vacio-${indice}`} />
            ))}
            {Array.from({ length: diasDelMes }, (_, indice) => {
              const numeroDia = indice + 1;
              const fechaDia = new Date(
                mesCalendario.getFullYear(),
                mesCalendario.getMonth(),
                numeroDia
              );
              const esHoy = esMismaFecha(fechaDia, fechaHoy);
              const estaSeleccionada = esMismaFecha(fechaDia, fechaSeleccionada);

              return (
                <Button
                  key={numeroDia}
                  variant={estaSeleccionada ? 'primary' : 'light'}
                  size="sm"
                  className={`rounded-circle p-0 mx-auto ${esHoy && !estaSeleccionada ? 'border border-success border-2 text-success fw-bold' : ''}`}
                  style={{ width: '27px', height: '27px', fontSize: '11px' }}
                  aria-label={`Seleccionar ${numeroDia} de ${nombreMes}`}
                  aria-pressed={estaSeleccionada}
                  onClick={() => setFechaSeleccionada(fechaDia)}
                >
                  {numeroDia}
                </Button>
              );
            })}
          </div>

          <small className="text-muted mt-2 mb-2" style={{ fontSize: '10px' }}>
            Fecha seleccionada: {fechaSeleccionada.toLocaleDateString('es-CO', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric'
            })}
          </small>
          <Button
            variant="success"
            size="sm"
            className="rounded-pill fw-bold w-100 py-1"
            style={{ fontSize: '12px' }}
            onClick={() => setSeccionActiva('agenda')}
          >
            Ver Agenda Completa
          </Button>
        </Card>
      </div>

      {/* 2. ÁREA DE CONTENIDO */}
      <div className="admin-main flex-grow-1 p-4">
        
        {/* ENCABEZADO CON DR. ALEJANDRO */}
        <div className="admin-topbar d-flex justify-content-between align-items-center mb-4">
          <div>
            <h3 className="fw-bold mb-0" style={{ color: '#102a56' }}>Zoolomascotas MX</h3>
          </div>

          <div className="admin-profile d-flex align-items-center gap-3 bg-white px-3 py-2 rounded-4 shadow-sm">
            <div className="text-end">
              <strong className="d-block text-dark small">{nombreAdministrador}</strong>
              <small className="text-muted d-block" style={{ fontSize: '11px' }}>Administrador</small>
            </div>
            <div className="admin-avatar" aria-label={`Perfil de ${nombreAdministrador}`}>
              {inicialesAdministrador}
            </div>
          </div>
        </div>

        {/* BANNER PRINCIPAL */}
        <Card className="admin-banner border-0 shadow-sm rounded-4 mb-4 overflow-hidden position-relative">
          <div className="admin-banner-content p-4 p-md-5 d-flex justify-content-between align-items-center position-relative">
            <img
              className="admin-banner-image"
              src={publicAsset('Barra.jpeg')}
              alt=""
              aria-hidden="true"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
            <div className="admin-banner-copy">
              <h2 className="fw-bold mb-2">
                Bienvenido, {nombreAdministrador}
              </h2>
              <p className="text-secondary small mb-0">
                {seccionActiva === 'dashboard' && 'Aquí tienes un resumen de la actividad reciente en el sistema.'}
                {seccionActiva === 'agenda' && 'Gestión y seguimiento de las citas asignadas a los veterinarios.'}
                {seccionActiva === 'consultas' && 'Consulta el historial clínico registrado por los veterinarios.'}
                {seccionActiva === 'tratamientos' && 'Control de medicamentos y tratamientos prescritos a los pacientes.'}
                {seccionActiva === 'usuarios' && 'Gestión de accesos, roles y usuarios registrados en la plataforma.'}
                {seccionActiva === 'inventario' && 'Control completo de stock, precios e insumos médicos.'}
                {seccionActiva === 'sedes' && 'Administración de las sedes y sus datos de contacto.'}
                {seccionActiva === 'pqrs' && 'Gestión de peticiones, quejas, reclamos y sugerencias de clientes.'}
              </p>
            </div>
          </div>
        </Card>

        {/* ---------------- MÓDULOS DEL ADMINISTRADOR ---------------- */}
        {seccionActiva === 'dashboard' && (
          <>
            {errorAgenda && (
              <Alert variant="danger" dismissible onClose={() => setErrorAgenda('')}>
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span>{errorAgenda}</span>
                  <Button variant="outline-danger" size="sm" onClick={reintentarCargaAgenda}>
                    Reintentar
                  </Button>
                </div>
              </Alert>
            )}
            {errorClinica && (
              <Alert variant="danger">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span>{errorClinica}</span>
                  <Button variant="outline-danger" size="sm" onClick={reintentarCargaClinica}>
                    Reintentar
                  </Button>
                </div>
              </Alert>
            )}
            <Row className="g-3 mb-4">
              <Col md={3}>
                <Card className="admin-stat-card admin-stat-card--green border-0 shadow-sm rounded-4 p-3 text-white">
                  <div className="d-flex align-items-center gap-3"><div className="fs-3">📅</div><div><h2 className="fw-bold mb-0">{cargandoAgenda ? '...' : citasDeHoy}</h2><small style={{ fontSize: '12px' }}>Citas para hoy</small></div></div>
                </Card>
              </Col>
              <Col md={3}>
                <Card className="admin-stat-card admin-stat-card--blue border-0 shadow-sm rounded-4 p-3 text-white">
                  <div className="d-flex align-items-center gap-3"><div className="fs-3">👥</div><div><h2 className="fw-bold mb-0">{usuarios.length}</h2><small style={{ fontSize: '12px' }}>Empleados registrados</small></div></div>
                </Card>
              </Col>
              <Col md={3}>
                <Card className="admin-stat-card admin-stat-card--cyan border-0 shadow-sm rounded-4 p-3 text-white">
                  <div className="d-flex align-items-center gap-3"><div className="fs-3">🐾</div><div><h2 className="fw-bold mb-0">{cargandoClinica ? '...' : errorClinica ? '—' : mascotasAtendidas30Dias}</h2><small style={{ fontSize: '12px' }}>Mascotas atendidas (30 días)</small></div></div>
                </Card>
              </Col>
              <Col md={3}>
                <Card className="admin-stat-card admin-stat-card--amber border-0 shadow-sm rounded-4 p-3 text-white">
                  <div className="d-flex align-items-center gap-3"><div className="fs-3">📦</div><div><h2 className="fw-bold mb-0">{cargandoInventario ? '...' : productos.length}</h2><small style={{ fontSize: '12px' }}>Productos en Inventario</small></div></div>
                </Card>
              </Col>
            </Row>

            <Row className="g-4">
              <Col lg={8}>
                <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
                  <h5 className="fw-bold text-dark mb-3">Últimas Citas Agendadas</h5>
                  <Table responsive hover className="align-middle mb-0">
                    <thead className="table-light">
                      <tr className="text-secondary small">
                        <th>Hora</th><th>Paciente</th><th>Motivo</th><th>Veterinario</th><th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cargandoAgenda ? (
                        <tr>
                          <td colSpan={5} className="py-4">
                            <Spinner size="sm" animation="border" className="me-2" />
                            Cargando citas...
                          </td>
                        </tr>
                      ) : errorAgenda ? (
                        <tr><td colSpan={5} className="py-4 text-muted">No se pudo cargar la agenda.</td></tr>
                      ) : ultimasCitas.length === 0 ? (
                        <tr><td colSpan={5} className="py-4 text-muted">No hay citas registradas.</td></tr>
                      ) : ultimasCitas.map((c) => (
                        <tr key={c.id}>
                          <td className="text-secondary small">{c.hora}</td>
                          <td className="fw-bold text-dark">{c.paciente}</td>
                          <td className="text-secondary small">{c.servicio}</td>
                          <td className="text-secondary small">{c.vet}</td>
                          <td>
                            <Button variant="primary" size="sm" className="rounded-pill px-3 fw-bold" onClick={() => setSeccionActiva('agenda')}>
                              Ir a la cita
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card>
              </Col>

              <Col lg={4}>
                <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
                  <h6 className="fw-bold text-primary mb-3">Mascotas Atendidas (30 días)</h6>
                  <div className="text-center py-2">
                    <div className="mx-auto rounded-circle border border-primary border-4 d-flex align-items-center justify-content-center flex-column" style={{ width: '90px', height: '90px', backgroundColor: '#f0f7ff' }}>
                      <span className="fw-bold fs-4 text-primary">{cargandoClinica ? '...' : errorClinica ? '—' : mascotasAtendidas30Dias}</span>
                      <small className="text-muted" style={{ fontSize: '10px' }}>Total</small>
                    </div>
                  </div>
                </Card>
              </Col>
            </Row>
          </>
        )}

        {seccionActiva === 'agenda' && (
          <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
            <h5 className="fw-bold text-primary mb-3">📅 Citas Agendadas por Veterinarios</h5>
            {errorAgenda && (
              <Alert variant="danger" dismissible onClose={() => setErrorAgenda('')}>
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span>{errorAgenda}</span>
                  <Button variant="outline-danger" size="sm" onClick={reintentarCargaAgenda}>
                    Reintentar
                  </Button>
                </div>
              </Alert>
            )}
            <Table responsive hover className="align-middle">
              <thead className="table-light">
                <tr className="small text-secondary">
                  <th>Fecha</th><th>Hora</th><th>Paciente</th><th>Veterinario Asignado</th><th>Servicio</th><th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {cargandoAgenda ? (
                  <tr>
                    <td colSpan={6} className="py-4">
                      <Spinner size="sm" animation="border" className="me-2" />
                      Cargando agenda...
                    </td>
                  </tr>
                ) : errorAgenda ? (
                  <tr><td colSpan={6} className="py-4 text-muted">No se pudo cargar la agenda.</td></tr>
                ) : agendaVeterinarios.length === 0 ? (
                  <tr><td colSpan={6} className="py-4 text-muted">No hay citas registradas.</td></tr>
                ) : agendaVeterinarios.map((a) => (
                  <tr key={a.id}>
                    <td>{a.fecha}</td>
                    <td className="fw-bold">{a.hora}</td>
                    <td className="fw-bold text-dark">{a.paciente}</td>
                    <td>{a.vet}</td>
                    <td><Badge bg="info">{a.servicio}</Badge></td>
                    <td><Badge bg={obtenerColorEstadoCita(a.estado)}>{a.estadoEtiqueta}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}

        {seccionActiva === 'consultas' && (
          <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h5 className="fw-bold text-primary mb-0">🩺 Historial de consultas clínicas</h5>
              <span className="small text-muted">Vista de solo lectura</span>
            </div>
            {errorClinica && (
              <Alert variant="danger">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span>{errorClinica}</span>
                  <Button variant="outline-danger" size="sm" onClick={reintentarCargaClinica}>
                    Reintentar
                  </Button>
                </div>
              </Alert>
            )}
            <Table responsive hover className="align-middle">
              <thead className="table-light">
                <tr className="small text-secondary">
                  <th>Fecha</th><th>Mascota</th><th>Cliente</th><th>Veterinario</th>
                  <th>Servicio</th><th>Diagnóstico</th><th>Tratamiento / observaciones</th>
                  <th>Medicamentos</th><th>Próximo control</th>
                </tr>
              </thead>
              <tbody>
                {cargandoClinica ? (
                  <tr><td colSpan={9} className="py-4"><Spinner size="sm" animation="border" className="me-2" />Cargando consultas clínicas...</td></tr>
                ) : errorClinica ? (
                  <tr><td colSpan={9} className="py-4 text-muted">No se pudieron cargar las consultas clínicas.</td></tr>
                ) : consultasClinicas.length === 0 ? (
                  <tr><td colSpan={9} className="py-4 text-muted">No hay consultas clínicas registradas.</td></tr>
                ) : consultasClinicas.map((consulta) => (
                  <tr key={consulta.id}>
                    <td className="text-nowrap">{consulta.fecha}</td>
                    <td className="fw-bold">{consulta.paciente}</td>
                    <td>{consulta.cliente}</td>
                    <td>{consulta.veterinario}</td>
                    <td>{consulta.servicio}</td>
                    <td>
                      {consulta.diagnostico}
                      <div className="small text-muted">
                        {consulta.peso ? `${consulta.peso} kg` : ''}
                        {consulta.temperatura != null ? ` · ${consulta.temperatura} °C` : ''}
                      </div>
                    </td>
                    <td>
                      {consulta.tratamiento}
                      {consulta.observaciones && <div className="small text-muted">{consulta.observaciones}</div>}
                    </td>
                    <td className="small">
                      {consulta.medicamentos.length === 0
                        ? '—'
                        : consulta.medicamentos.map((medicamento) => [
                            medicamento.nombre,
                            medicamento.dosis,
                            medicamento.frecuencia,
                            medicamento.duracionDias && `${medicamento.duracionDias} días`,
                          ].filter(Boolean).join(' · ')).join('; ')}
                    </td>
                    <td className="text-nowrap">{consulta.proximoControl}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}

        {seccionActiva === 'tratamientos' && (
          <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
            <h5 className="fw-bold text-primary mb-3">💉 Tratamientos Prescritos</h5>
            {errorClinica && (
              <Alert variant="danger">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span>{errorClinica}</span>
                  <Button variant="outline-danger" size="sm" onClick={reintentarCargaClinica}>
                    Reintentar
                  </Button>
                </div>
              </Alert>
            )}
            <Table responsive hover className="align-middle">
              <thead className="table-light">
                <tr className="small text-secondary">
                  <th>Mascota</th><th>Dueño</th><th>Tratamiento</th><th>Dosis / Frecuencia</th><th>Veterinario</th><th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {cargandoClinica ? (
                  <tr><td colSpan={6} className="py-4"><Spinner size="sm" animation="border" className="me-2" />Cargando tratamientos...</td></tr>
                ) : errorClinica ? (
                  <tr><td colSpan={6} className="py-4 text-muted">No se pudieron cargar los tratamientos.</td></tr>
                ) : tratamientos.length === 0 ? (
                  <tr><td colSpan={6} className="py-4 text-muted">No hay tratamientos registrados.</td></tr>
                ) : tratamientos.map((t) => (
                  <tr key={t.id}>
                    <td className="fw-bold text-dark">{t.paciente}</td>
                    <td className="text-secondary">{t.dueno}</td>
                    <td className="fw-bold text-primary">{t.tratamiento}</td>
                    <td className="small">{t.dosis}</td>
                    <td>{t.vet}</td>
                    <td><Badge bg={t.estado === 'En curso' ? 'warning' : t.estado === 'Finalizado' ? 'success' : 'secondary'}>{t.estado}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}

        {seccionActiva === 'usuarios' && (
          <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold text-dark mb-0">👥 Usuarios del Sistema y Roles</h5>
              <Button
                variant="primary"
                className="rounded-pill px-4 fw-bold"
                onClick={abrirModalCrearUsuario}
                disabled={cargandoUsuarios}
              >
                + Registrar Nuevo Usuario
              </Button>
            </div>
            {errorUsuarios && (
              <Alert variant="danger" dismissible onClose={() => setErrorUsuarios('')}>
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span>{errorUsuarios}</span>
                  <Button variant="outline-danger" size="sm" onClick={reintentarCargaUsuarios}>
                    Reintentar
                  </Button>
                </div>
              </Alert>
            )}
            <InputGroup className="mb-3 rounded-pill overflow-hidden bg-light border">
              <InputGroup.Text className="bg-transparent border-0">🔍</InputGroup.Text>
              <Form.Control
                type="text"
                placeholder="Buscar usuario..."
                className="bg-transparent border-0 py-2"
                value={busquedaUsuario}
                onChange={(e) => setBusquedaUsuario(e.target.value)}
              />
            </InputGroup>
            <Table responsive hover className="align-middle">
              <thead className="table-light">
                <tr className="small text-secondary">
                  <th>Nombre Completo</th><th>Correo Electrónico</th><th>Rol Asignado</th><th>Estado</th><th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {cargandoUsuarios ? (
                  <tr>
                    <td colSpan={5} className="py-4">
                      <Spinner size="sm" animation="border" className="me-2" />
                      Cargando usuarios del personal...
                    </td>
                  </tr>
                ) : usuariosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-4 text-muted">
                      {usuarios.length === 0
                        ? 'No hay usuarios de personal registrados.'
                        : 'No se encontraron usuarios.'}
                    </td>
                  </tr>
                ) : usuariosFiltrados.map((u) => (
                  <tr key={u._id}>
                    <td className="fw-bold text-dark">{obtenerNombreUsuario(u) || 'Nombre no disponible'}</td>
                    <td className="text-secondary">{u.correo}</td>
                    <td><Badge bg="info">{obtenerEtiquetaRol(u.rol)}</Badge></td>
                    <td><Badge bg={u.activo ? 'success' : 'danger'}>{u.activo ? 'Activo' : 'Inactivo'}</Badge></td>
                    <td>
                      <Button
                        variant="outline-primary"
                        size="sm"
                        className="rounded-pill me-2 px-3"
                        onClick={() => abrirModalEditarUsuario(u)}
                        disabled={usuarioActualizandoId === u._id}
                      >
                        Editar
                      </Button>
                      <Button
                        variant={u.activo ? 'outline-danger' : 'outline-success'}
                        size="sm"
                        className="rounded-pill px-3"
                        onClick={() => cambiarEstadoUsuario(u)}
                        disabled={
                          usuarioActualizandoId === u._id ||
                          (u.activo && String(u._id) === String(usuarioActual.id))
                        }
                        title={
                          u.activo && String(u._id) === String(usuarioActual.id)
                            ? 'No puedes inactivar tu propia cuenta.'
                            : undefined
                        }
                      >
                        {usuarioActualizandoId === u._id
                          ? 'Actualizando...'
                          : u.activo ? 'Inactivar' : 'Activar'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}

        {seccionActiva === 'inventario' && (
          <>
            <Row className="g-3 mb-4">
              <Col md={4}>
                <Card className="border-0 shadow-sm rounded-4 p-3 bg-white border-start border-primary border-4">
                  <h3 className="fw-bold text-primary mb-0">{cargandoInventario ? '...' : productos.length}</h3>
                  <small className="text-muted fw-semibold">Total Productos</small>
                </Card>
              </Col>
              <Col md={4}>
                <Card className="border-0 shadow-sm rounded-4 p-3 bg-white border-start border-danger border-4">
                  <h3 className="fw-bold text-danger mb-0">{cargandoInventario ? '...' : productos.filter((p) => p.bajoStock).length}</h3>
                  <small className="text-muted fw-semibold">Stock Crítico</small>
                </Card>
              </Col>
              <Col md={4}>
                <Card className="border-0 shadow-sm rounded-4 p-3 bg-white border-start border-success border-4">
                  <h3 className="fw-bold text-success mb-0">$ {cargandoInventario ? '...' : productos.reduce((acc, p) => acc + (p.precio * p.stock), 0).toLocaleString()}</h3>
                  <small className="text-muted fw-semibold">Valor Total Inventario</small>
                </Card>
              </Col>
            </Row>

            {errorInventario && (
              <Alert variant="danger" dismissible onClose={() => setErrorInventario('')}>
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span>{errorInventario}</span>
                  <Button variant="outline-danger" size="sm" onClick={reintentarCargaInventario}>
                    Reintentar
                  </Button>
                </div>
              </Alert>
            )}

            {categorias.length === 0 && !cargandoInventario && (
              <Alert variant="info">
                No hay categorías registradas. Crea una categoría antes de agregar productos.
              </Alert>
            )}

            <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h5 className="fw-bold text-dark mb-0">📦 Catálogo General e Insumos Médicos</h5>
                <div className="d-flex flex-wrap gap-2">
                  <Button
                    variant="outline-primary"
                    className="rounded-pill px-4 fw-bold"
                    onClick={() => {
                      setNombreCategoria('');
                      setShowModalCategoria(true);
                    }}
                  >
                    + Nueva Categoría
                  </Button>
                  <Button
                    variant="primary"
                    className="rounded-pill px-4 fw-bold"
                    onClick={abrirModalCrearProducto}
                    disabled={cargandoInventario || categorias.length === 0}
                  >
                    + Agregar Nuevo Producto
                  </Button>
                </div>
              </div>

              <InputGroup className="mb-3 rounded-pill overflow-hidden bg-light border">
                <InputGroup.Text className="bg-transparent border-0">🔍</InputGroup.Text>
                <Form.Control
                  type="text"
                  placeholder="Buscar producto..."
                  className="bg-transparent border-0 py-2"
                  value={busquedaInventario}
                  onChange={(e) => setBusquedaInventario(e.target.value)}
                />
              </InputGroup>

              <Table responsive hover className="align-middle text-center">
                <thead className="table-light">
                  <tr className="small text-secondary">
                    <th>Imagen</th><th>Producto</th><th>Categoría</th><th>Precio Unitario</th><th>Stock actual / mínimo</th><th>Estado Stock</th><th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {cargandoInventario ? (
                    <tr>
                      <td colSpan={7} className="py-4">
                        <Spinner size="sm" animation="border" className="me-2" />
                        Cargando inventario...
                      </td>
                    </tr>
                  ) : productosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-4 text-muted">
                        {productos.length === 0 ? 'No hay productos registrados.' : 'No se encontraron productos.'}
                      </td>
                    </tr>
                  ) : productosFiltrados.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <img
                          src={publicAsset('Logo.jpeg')}
                          alt={p.nombre}
                          className="rounded-3 border"
                          style={{ width: '45px', height: '45px', objectFit: 'cover' }}
                          onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = publicAsset('Logo.jpeg'); }}
                        />
                      </td>
                      <td className="text-dark text-start">
                        <strong className="d-block">{p.nombre}</strong>
                        <small className="text-muted">{p.codigo} · {p.unidad}</small>
                      </td>
                      <td><Badge bg="secondary">{p.categoria}</Badge></td>
                      <td className="fw-bold text-success">${p.precio.toLocaleString()}</td>
                      <td className="fw-bold">{p.stock} / {p.stockMinimo}</td>
                      <td>
                        <Badge bg={p.bajoStock ? 'danger' : 'success'} className="rounded-pill">
                          {p.bajoStock ? 'Bajo Stock' : 'En Stock'}
                        </Badge>
                      </td>
                      <td>
                        <Button variant="outline-primary" size="sm" className="rounded-pill me-2 px-3" onClick={() => abrirModalEditarProducto(p)}>
                          ✏️ Editar
                        </Button>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          className="rounded-pill px-3"
                          onClick={() => eliminarProducto(p.id)}
                          disabled={productoEliminandoId === p.id}
                        >
                          🗑️ Eliminar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          </>
        )}

        {seccionActiva === 'pqrs' && (
          <Card className="border-0 shadow-sm rounded-4 p-4 bg-white">
            <h5 className="fw-bold text-primary mb-3">❗ Peticiones, Quejas y Reclamos</h5>
            {errorClinica && (
              <Alert variant="danger">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span>{errorClinica}</span>
                  <Button variant="outline-danger" size="sm" onClick={reintentarCargaClinica}>
                    Reintentar
                  </Button>
                </div>
              </Alert>
            )}
            <Table responsive hover className="align-middle">
              <thead className="table-light">
                <tr className="small text-secondary">
                  <th>Fecha</th><th>Usuario</th><th>Tipo</th><th>Asunto</th>
                  <th>Descripción</th><th>Historia clínica</th><th>Respuesta</th><th>Estado</th><th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {cargandoClinica ? (
                  <tr><td colSpan={9} className="py-4"><Spinner size="sm" animation="border" className="me-2" />Cargando PQRS...</td></tr>
                ) : errorClinica ? (
                  <tr><td colSpan={9} className="py-4 text-muted">No se pudieron cargar las PQRS.</td></tr>
                ) : pqrs.length === 0 ? (
                  <tr><td colSpan={9} className="py-4 text-muted">No hay solicitudes registradas.</td></tr>
                ) : pqrs.map((solicitud) => (
                  <tr key={solicitud.id}>
                    <td>{solicitud.fecha}</td>
                    <td className="fw-bold">{solicitud.nombreCliente}</td>
                    <td><Badge bg="info">{solicitud.tipo}</Badge></td>
                    <td>{solicitud.asunto}</td>
                    <td className="text-break" style={{ minWidth: 240, maxWidth: 360, whiteSpace: 'pre-wrap' }}>{solicitud.descripcion}</td>
                    <td>
                      {esSolicitudHistoriaClinica(solicitud)
                        ? solicitud.mascotaHistoriaClinica?.nombre
                          ? `Solicitada · ${solicitud.mascotaHistoriaClinica.nombre}`
                          : 'Solicitada'
                        : '—'}
                    </td>
                    <td className="text-break" style={{ minWidth: 240, maxWidth: 360, whiteSpace: 'pre-wrap' }}>{solicitud.respuesta || '—'}</td>
                    <td><Badge bg={solicitud.estado === 'Resuelto' ? 'success' : solicitud.estado === 'En proceso' ? 'info' : 'warning'}>{solicitud.estado}</Badge></td>
                    <td>
                      {solicitud.estado !== 'Resuelto' && (
                        <Button
                          variant="outline-primary"
                          size="sm"
                          className="rounded-pill px-3"
                          onClick={() => responderPqrs(solicitud)}
                          disabled={pqrsActualizandoId === solicitud.id}
                        >
                          {pqrsActualizandoId === solicitud.id ? (
                            <><Spinner size="sm" animation="border" className="me-2" />Enviando</>
                          ) : 'Responder'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}

        {seccionActiva === 'sedes' && <SedesSection />}

      </div>

      <Modal show={showModalUsuario} onHide={() => setShowModalUsuario(false)} centered className="rounded-4">
        <Modal.Header closeButton className="border-0">
          <Modal.Title className="fw-bold text-primary fs-5">
            {usuarioEditar ? 'Editar Usuario del Personal' : 'Registrar Usuario del Personal'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={guardarUsuario}>
          <Modal.Body>
            <Form.Group className="mb-2" controlId="usuario-rol">
              <Form.Label className="small fw-bold">Rol</Form.Label>
              <Form.Select
                value={formUsuario.rol}
                onChange={(e) => setFormUsuario({ ...formUsuario, rol: e.target.value })}
                disabled={Boolean(usuarioEditar)}
                required
              >
                {ROLES_PERSONAL.map((rol) => (
                  <option key={rol.value} value={rol.value}>{rol.label}</option>
                ))}
              </Form.Select>
              {usuarioEditar && (
                <Form.Text className="text-muted">
                  El rol no se puede cambiar desde esta edición para conservar el perfil laboral asociado.
                </Form.Text>
              )}
            </Form.Group>

            <Row className="g-2 mb-2">
              <Col md={6}>
                <Form.Group controlId="usuario-nombres">
                  <Form.Label className="small fw-bold">Nombres</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    maxLength={100}
                    value={formUsuario.nombres}
                    onChange={(e) => setFormUsuario({ ...formUsuario, nombres: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="usuario-apellidos">
                  <Form.Label className="small fw-bold">Apellidos</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    maxLength={100}
                    value={formUsuario.apellidos}
                    onChange={(e) => setFormUsuario({ ...formUsuario, apellidos: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row className="g-2 mb-2">
              <Col md={5}>
                <Form.Group controlId="usuario-tipo-documento">
                  <Form.Label className="small fw-bold">Tipo de documento</Form.Label>
                  <Form.Select
                    value={formUsuario.tipoDocumento}
                    onChange={(e) => setFormUsuario({ ...formUsuario, tipoDocumento: e.target.value })}
                    required
                  >
                    {['CC', 'CE', 'PA', 'RFC', 'INE'].map((tipo) => (
                      <option key={tipo} value={tipo}>{tipo}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={7}>
                <Form.Group controlId="usuario-documento">
                  <Form.Label className="small fw-bold">Documento</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    value={formUsuario.documento}
                    onChange={(e) => setFormUsuario({ ...formUsuario, documento: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-2" controlId="usuario-correo">
              <Form.Label className="small fw-bold">Correo electrónico</Form.Label>
              <Form.Control
                type="email"
                required
                value={formUsuario.correo}
                onChange={(e) => setFormUsuario({ ...formUsuario, correo: e.target.value })}
              />
            </Form.Group>

            <Form.Group className="mb-2" controlId="usuario-telefono">
              <Form.Label className="small fw-bold">Teléfono</Form.Label>
              <Form.Control
                type="tel"
                required
                value={formUsuario.telefono}
                onChange={(e) => setFormUsuario({ ...formUsuario, telefono: e.target.value })}
              />
            </Form.Group>

            {!usuarioEditar && (
              <Form.Group className="mb-2" controlId="usuario-password">
                <Form.Label className="small fw-bold">Contraseña inicial</Form.Label>
                <Form.Control
                  type="password"
                  autoComplete="new-password"
                  required
                  value={formUsuario.password}
                  onChange={(e) => setFormUsuario({ ...formUsuario, password: e.target.value })}
                />
              </Form.Group>
            )}

            <Form.Group className="mb-2" controlId="usuario-cargo">
              <Form.Label className="small fw-bold">Cargo</Form.Label>
              <Form.Control
                type="text"
                value={formUsuario.cargo}
                onChange={(e) => setFormUsuario({ ...formUsuario, cargo: e.target.value })}
              />
            </Form.Group>

            {formUsuario.rol === 'VETERINARIO' && (
              <Form.Group className="mb-2" controlId="usuario-tarjeta-profesional">
                <Form.Label className="small fw-bold">Tarjeta profesional</Form.Label>
                <Form.Control
                  type="text"
                  required
                  value={formUsuario.tarjetaProfesional}
                  onChange={(e) => setFormUsuario({ ...formUsuario, tarjetaProfesional: e.target.value })}
                />
              </Form.Group>
            )}

            {formUsuario.rol === 'RECEPCIONISTA' && (
              <Form.Group className="mb-2" controlId="usuario-turno">
                <Form.Label className="small fw-bold">Turno</Form.Label>
                <Form.Select
                  value={formUsuario.turno}
                  onChange={(e) => setFormUsuario({ ...formUsuario, turno: e.target.value })}
                >
                  {['MAÑANA', 'TARDE', 'NOCHE', 'ROTATIVO'].map((turno) => (
                    <option key={turno} value={turno}>{turno}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            )}
          </Modal.Body>
          <Modal.Footer className="border-0">
            <Button
              variant="light"
              className="rounded-pill fw-bold"
              onClick={() => setShowModalUsuario(false)}
              disabled={guardandoUsuario}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="rounded-pill fw-bold px-4"
              disabled={guardandoUsuario}
            >
              {guardandoUsuario ? 'Guardando...' : usuarioEditar ? 'Guardar Cambios' : 'Registrar Usuario'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* MODAL CREAR / EDITAR PRODUCTO */}
      <Modal show={showModalProducto} onHide={() => setShowModalProducto(false)} centered className="rounded-4">
        <Modal.Header closeButton className="border-0">
          <Modal.Title className="fw-bold text-primary fs-5">
            {productoEditar ? '✏️ Editar Producto' : '📦 Registrar Producto en Inventario'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={guardarProducto}>
          <Modal.Body>
            <Form.Group className="mb-2" controlId="producto-codigo">
              <Form.Label className="small fw-bold">Código</Form.Label>
              <Form.Control
                type="text"
                required
                maxLength={30}
                placeholder="Ej. VAC-RAB-001"
                value={formProducto.codigo}
                onChange={(e) => setFormProducto({ ...formProducto, codigo: e.target.value })}
              />
            </Form.Group>

            <Form.Group className="mb-2" controlId="producto-nombre">
              <Form.Label className="small fw-bold">Nombre del Producto</Form.Label>
              <Form.Control
                type="text"
                required
                maxLength={120}
                placeholder="Ej. Vacuna Rabia Canina"
                value={formProducto.nombre}
                onChange={(e) => setFormProducto({ ...formProducto, nombre: e.target.value })}
              />
            </Form.Group>

            <Row className="g-2 mb-2">
              <Col md={6}>
                <Form.Group controlId="producto-unidad">
                  <Form.Label className="small fw-bold">Unidad</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    maxLength={30}
                    placeholder="Ej. unidad, frasco, kg"
                    value={formProducto.unidad}
                    onChange={(e) => setFormProducto({ ...formProducto, unidad: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="producto-categoria">
                  <Form.Label className="small fw-bold">Categoría</Form.Label>
                  <Form.Select
                    required
                    value={formProducto.categoriaId}
                    onChange={(e) => setFormProducto({ ...formProducto, categoriaId: e.target.value })}
                  >
                    <option value="">Selecciona una categoría</option>
                    {categorias.map((categoria) => (
                      <option key={categoria._id} value={categoria._id}>{categoria.nombre}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <Row className="g-2 mb-2">
              <Col md={4}>
                <Form.Group controlId="producto-precio">
                  <Form.Label className="small fw-bold">Precio ($)</Form.Label>
                  <Form.Control
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    placeholder="35000"
                    value={formProducto.precio}
                    onChange={(e) => setFormProducto({ ...formProducto, precio: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group controlId="producto-stock">
                  <Form.Label className="small fw-bold">Stock actual</Form.Label>
                  <Form.Control
                    type="number"
                    required
                    min="0"
                    step="1"
                    placeholder="15"
                    value={formProducto.stock}
                    onChange={(e) => setFormProducto({ ...formProducto, stock: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group controlId="producto-stock-minimo">
                  <Form.Label className="small fw-bold">Stock mínimo</Form.Label>
                  <Form.Control
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={formProducto.stockMinimo}
                    onChange={(e) => setFormProducto({ ...formProducto, stockMinimo: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer className="border-0">
            <Button
              variant="light"
              className="rounded-pill fw-bold"
              onClick={() => setShowModalProducto(false)}
              disabled={guardandoProducto}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="rounded-pill fw-bold px-4"
              disabled={guardandoProducto || categorias.length === 0}
            >
              {guardandoProducto ? 'Guardando...' : productoEditar ? 'Guardar Cambios' : 'Crear Producto'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={showModalCategoria} onHide={() => setShowModalCategoria(false)} centered className="rounded-4">
        <Modal.Header closeButton className="border-0">
          <Modal.Title className="fw-bold text-primary fs-5">Registrar Categoría</Modal.Title>
        </Modal.Header>
        <Form onSubmit={guardarCategoria}>
          <Modal.Body>
            <Form.Group controlId="categoria-nombre">
              <Form.Label className="small fw-bold">Nombre de la categoría</Form.Label>
              <Form.Control
                type="text"
                required
                maxLength={60}
                placeholder="Ej. Medicamentos"
                value={nombreCategoria}
                onChange={(e) => setNombreCategoria(e.target.value)}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="border-0">
            <Button
              variant="light"
              className="rounded-pill fw-bold"
              onClick={() => setShowModalCategoria(false)}
              disabled={guardandoCategoria}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="rounded-pill fw-bold px-4"
              disabled={guardandoCategoria}
            >
              {guardandoCategoria ? 'Guardando...' : 'Registrar Categoría'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

    </div>
  );
};