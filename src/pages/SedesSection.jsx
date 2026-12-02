import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Form, Modal, Spinner, Table } from 'react-bootstrap';
import { sedesApi } from '../services/sedes.services';
import Swal from 'sweetalert2';

const LIMITE_SEDES = 10;

const formularioVacio = {
  nombre: '',
  ciudad: '',
  direccion: '',
  telefono: '',
  correo: '',
  horarioAtencion: '',
  activa: true,
};

const mensajeDeError = (error) =>
  error.response?.data?.msg ||
  error.response?.data?.message ||
  error.message ||
  'Ocurrió un error inesperado.';

export const SedesSection = () => {
  const [sedes, setSedes] = useState([]);
  const [paginacion, setPaginacion] = useState({ pagina: 1, totalPaginas: 1 });
  const [pagina, setPagina] = useState(1);
  const [filtroActiva, setFiltroActiva] = useState('true');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [modoModal, setModoModal] = useState('create');
  const [sedeSeleccionada, setSedeSeleccionada] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState('');
  const [formulario, setFormulario] = useState(formularioVacio);

  const cargarSedes = useCallback(async (paginaSolicitada = pagina, activa = filtroActiva) => {
    try {
      const respuesta = await sedesApi.list({
        pagina: paginaSolicitada,
        limite: LIMITE_SEDES,
        activa,
      });
      const resultado = respuesta.data.data;
      setSedes(resultado.sedes);
      setPaginacion(resultado.paginacion);
      setError('');
      return resultado;
    } catch (errorPeticion) {
      setError(mensajeDeError(errorPeticion));
      return null;
    } finally {
      setCargando(false);
    }
  }, [filtroActiva, pagina]);

  useEffect(() => {
    let solicitudActiva = true;

    sedesApi.list({ pagina, limite: LIMITE_SEDES, activa: filtroActiva })
      .then((respuesta) => {
        if (!solicitudActiva) return;
        const resultado = respuesta.data.data;
        setSedes(resultado.sedes);
        setPaginacion(resultado.paginacion);
        setError('');
      })
      .catch((errorPeticion) => {
        if (solicitudActiva) setError(mensajeDeError(errorPeticion));
      })
      .finally(() => {
        if (solicitudActiva) setCargando(false);
      });

    return () => {
      solicitudActiva = false;
    };
  }, [pagina, filtroActiva]);

  const abrirCrear = () => {
    setModoModal('create');
    setSedeSeleccionada(null);
    setFormulario(formularioVacio);
    setError('');
    setModalVisible(true);
  };

  const abrirEditar = (sede) => {
    setModoModal('edit');
    setSedeSeleccionada(sede);
    setFormulario({
      nombre: sede.nombre || '',
      ciudad: sede.ciudad || '',
      direccion: sede.direccion || '',
      telefono: sede.telefono || '',
      correo: sede.correo || '',
      horarioAtencion: sede.horarioAtencion || '',
      activa: sede.activa !== false,
    });
    setError('');
    setModalVisible(true);
  };

  const abrirDetalle = async (id) => {
    setModoModal('view');
    setSedeSeleccionada(null);
    setCargandoDetalle(true);
    setErrorDetalle('');
    setModalVisible(true);

    try {
      const respuesta = await sedesApi.getById(id);
      setSedeSeleccionada(respuesta.data.data);
    } catch (errorPeticion) {
      setErrorDetalle(mensajeDeError(errorPeticion));
    } finally {
      setCargandoDetalle(false);
    }
  };

  const guardarSede = async (evento) => {
    evento.preventDefault();
    setGuardando(true);
    setCargando(true);
    setError('');

    const datos = {
      nombre: formulario.nombre.trim(),
      ciudad: formulario.ciudad.trim(),
      direccion: formulario.direccion.trim(),
      telefono: formulario.telefono.trim() || (modoModal === 'edit' ? null : undefined),
      correo: formulario.correo.trim() || (modoModal === 'edit' ? null : undefined),
      horarioAtencion: formulario.horarioAtencion.trim() || (modoModal === 'edit' ? '' : undefined),
      activa: formulario.activa,
    };

    try {
      const respuesta = modoModal === 'edit'
        ? await sedesApi.update(sedeSeleccionada._id, datos)
        : await sedesApi.create(datos);

      setModalVisible(false);
      await Swal.fire({
        icon: 'success',
        title: modoModal === 'edit' ? 'Sede actualizada' : 'Sede registrada',
        text: respuesta.data.msg || 'La información se guardó correctamente.',
        confirmButtonColor: '#2874c8',
        timer: 1500,
        showConfirmButton: false,
      });

      const paginaDestino = modoModal === 'create' ? 1 : pagina;
      if (paginaDestino !== pagina) {
        setPagina(paginaDestino);
      } else {
        await cargarSedes(paginaDestino, filtroActiva);
      }
    } catch (errorPeticion) {
      setError(mensajeDeError(errorPeticion));
      setCargando(false);
    } finally {
      setGuardando(false);
    }
  };

  const eliminarSede = async (sede) => {
    const confirmacion = await Swal.fire({
      title: '¿Eliminar sede?',
      text: `La sede "${sede.nombre}" se eliminará permanentemente. Esta acción no se puede deshacer.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      reverseButtons: true,
    });
    if (!confirmacion.isConfirmed) return;

    setError('');
    setCargando(true);

    try {
      await sedesApi.remove(sede._id);
      await Swal.fire({
        icon: 'success',
        title: 'Sede eliminada',
        text: 'La sede se eliminó permanentemente.',
        confirmButtonColor: '#2874c8',
        timer: 1500,
        showConfirmButton: false,
      });
      const resultado = await cargarSedes(pagina, filtroActiva);
      if (resultado && resultado.sedes.length === 0 && pagina > 1) {
        setPagina(pagina - 1);
      }
    } catch (errorPeticion) {
      setError(mensajeDeError(errorPeticion));
      setCargando(false);
    }
  };

  const actualizarCampo = (evento) => {
    const { name, value, checked, type } = evento.target;
    setFormulario((actual) => ({
      ...actual,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div>
          <h5 className="fw-bold text-primary mb-1">📍 Gestión de Sedes</h5>
          <small className="text-muted">Consulta y administra la información de las sedes.</small>
        </div>
        <Button variant="primary" className="rounded-pill px-4 fw-bold" onClick={abrirCrear}>
          + Agregar sede
        </Button>
      </div>

      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}

      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <Form.Group className="d-flex align-items-center gap-2">
          <Form.Label className="mb-0 small fw-bold">Estado:</Form.Label>
          <Form.Select
            aria-label="Filtrar sedes por estado"
            value={filtroActiva}
            onChange={(evento) => {
                setCargando(true);
              setPagina(1);
              setFiltroActiva(evento.target.value);
            }}
          >
            <option value="true">Activas</option>
            <option value="false">Inactivas</option>
            <option value="">Todas</option>
          </Form.Select>
        </Form.Group>
        <Button variant="outline-primary" size="sm" onClick={() => {
          setCargando(true);
          cargarSedes(pagina, filtroActiva);
        }} disabled={cargando}>
          Actualizar lista
        </Button>
      </div>

      <div className="bg-white rounded-4 shadow-sm p-3">
        {cargando ? (
          <div className="text-center py-5">
            <Spinner animation="border" role="status" variant="primary">
              <span className="visually-hidden">Cargando sedes...</span>
            </Spinner>
            <div className="small text-muted mt-2">Cargando sedes...</div>
          </div>
        ) : sedes.length === 0 ? (
          <div className="text-center text-muted py-5">
            No hay sedes {filtroActiva === 'true' ? 'activas' : filtroActiva === 'false' ? 'inactivas' : ''} para mostrar.
          </div>
        ) : (
          <Table responsive hover className="align-middle mb-0">
            <thead className="table-light">
              <tr className="small text-secondary">
                <th>Nombre</th>
                <th>Ciudad</th>
                <th>Dirección</th>
                <th>Contacto</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {sedes.map((sede) => (
                <tr key={sede._id}>
                  <td className="fw-bold text-dark">{sede.nombre}</td>
                  <td>{sede.ciudad}</td>
                  <td>{sede.direccion}</td>
                  <td className="small">
                    {sede.telefono && <div>{sede.telefono}</div>}
                    {sede.correo && <div>{sede.correo}</div>}
                    {!sede.telefono && !sede.correo && <span className="text-muted">Sin contacto</span>}
                  </td>
                  <td><Badge bg={sede.activa ? 'success' : 'secondary'}>{sede.activa ? 'Activa' : 'Inactiva'}</Badge></td>
                  <td className="text-nowrap">
                    <Button variant="outline-primary" size="sm" className="rounded-pill me-1" onClick={() => abrirDetalle(sede._id)}>
                      Ver
                    </Button>
                    <Button variant="outline-secondary" size="sm" className="rounded-pill me-1" onClick={() => abrirEditar(sede)}>
                      Editar
                    </Button>
                    <Button variant="outline-danger" size="sm" className="rounded-pill" onClick={() => eliminarSede(sede)}>
                      Eliminar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        {paginacion.totalPaginas > 1 && (
          <div className="d-flex justify-content-between align-items-center mt-3">
            <small className="text-muted">
              Página {paginacion.pagina} de {paginacion.totalPaginas} ({paginacion.total} sedes)
            </small>
            <div className="d-flex gap-2">
              <Button
                variant="outline-primary"
                size="sm"
                disabled={pagina <= 1 || cargando}
                onClick={() => {
                  setCargando(true);
                  setPagina((actual) => actual - 1);
                }}
              >
                Anterior
              </Button>
              <Button
                variant="outline-primary"
                size="sm"
                disabled={pagina >= paginacion.totalPaginas || cargando}
                onClick={() => {
                  setCargando(true);
                  setPagina((actual) => actual + 1);
                }}
              >
                Siguiente
              </Button>
            </div>
          </div>
        )}
      </div>

      <Modal show={modalVisible} onHide={() => setModalVisible(false)} centered>
        <Modal.Header closeButton className="border-0">
          <Modal.Title className="fw-bold text-primary fs-5">
            {modoModal === 'view' ? 'Detalle de sede' : modoModal === 'edit' ? 'Editar sede' : 'Registrar sede'}
          </Modal.Title>
        </Modal.Header>

        {modoModal === 'view' ? (
          <Modal.Body>
            {errorDetalle && <Alert variant="danger">{errorDetalle}</Alert>}
            {cargandoDetalle ? (
              <div className="text-center py-4"><Spinner animation="border" role="status" /></div>
            ) : sedeSeleccionada && (
              <dl className="row mb-0">
                <dt className="col-sm-4">Nombre</dt><dd className="col-sm-8">{sedeSeleccionada.nombre}</dd>
                <dt className="col-sm-4">Ciudad</dt><dd className="col-sm-8">{sedeSeleccionada.ciudad}</dd>
                <dt className="col-sm-4">Dirección</dt><dd className="col-sm-8">{sedeSeleccionada.direccion}</dd>
                <dt className="col-sm-4">Teléfono</dt><dd className="col-sm-8">{sedeSeleccionada.telefono || 'No registrado'}</dd>
                <dt className="col-sm-4">Correo</dt><dd className="col-sm-8">{sedeSeleccionada.correo || 'No registrado'}</dd>
                <dt className="col-sm-4">Horario</dt><dd className="col-sm-8">{sedeSeleccionada.horarioAtencion || 'No registrado'}</dd>
                <dt className="col-sm-4">Estado</dt><dd className="col-sm-8">{sedeSeleccionada.activa ? 'Activa' : 'Inactiva'}</dd>
              </dl>
            )}
          </Modal.Body>
        ) : (
          <Form onSubmit={guardarSede}>
            <Modal.Body>
              {error && <Alert variant="danger">{error}</Alert>}
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Nombre *</Form.Label>
                <Form.Control
                  name="nombre"
                  required
                  minLength={2}
                  maxLength={80}
                  value={formulario.nombre}
                  onChange={actualizarCampo}
                />
                <Form.Text className="text-muted">Entre 2 y 80 caracteres.</Form.Text>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Ciudad o municipio *</Form.Label>
                <Form.Control name="ciudad" required value={formulario.ciudad} onChange={actualizarCampo} />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Dirección *</Form.Label>
                <Form.Control
                  name="direccion"
                  required
                  minLength={5}
                  value={formulario.direccion}
                  onChange={actualizarCampo}
                />
                <Form.Text className="text-muted">Mínimo 5 caracteres.</Form.Text>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Teléfono</Form.Label>
                <Form.Control
                  name="telefono"
                  type="tel"
                  pattern={"[0-9+()\\s-]{7,20}"}
                  title="Usa entre 7 y 20 caracteres: números, espacios, +, -, paréntesis."
                  value={formulario.telefono}
                  onChange={actualizarCampo}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Correo de contacto</Form.Label>
                <Form.Control name="correo" type="email" value={formulario.correo} onChange={actualizarCampo} />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Horario de atención</Form.Label>
                <Form.Control
                  name="horarioAtencion"
                  value={formulario.horarioAtencion}
                  onChange={actualizarCampo}
                />
              </Form.Group>
              <Form.Check
                name="activa"
                type="checkbox"
                label="Sede activa"
                checked={formulario.activa}
                onChange={actualizarCampo}
              />
            </Modal.Body>
            <Modal.Footer className="border-0">
              <Button variant="light" className="rounded-pill fw-bold" onClick={() => setModalVisible(false)}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary" className="rounded-pill fw-bold px-4" disabled={guardando}>
                {guardando ? 'Guardando...' : modoModal === 'edit' ? 'Guardar cambios' : 'Crear sede'}
              </Button>
            </Modal.Footer>
          </Form>
        )}
      </Modal>
    </>
  );
};
