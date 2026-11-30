import { useState } from 'react';
import { Alert, Button, Card, Container, Form } from 'react-bootstrap';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import { authApi } from '../services/auth.services.js';

export const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [contrasena, setContrasena] = useState('');
  const [confirmarContrasena, setConfirmarContrasena] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const restablecerContrasena = async (e) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('El enlace no es válido. Solicita uno nuevo.');
      return;
    }
    if (contrasena.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (contrasena !== confirmarContrasena) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setEnviando(true);
    try {
      await authApi.resetPassword({ token, password: contrasena });
      await Swal.fire({
        icon: 'success',
        title: 'Contraseña actualizada',
        text: 'Ya puedes iniciar sesión con tu nueva contraseña.',
        confirmButtonColor: '#0288d1'
      });
      navigate('/login', { replace: true });
    } catch (error) {
      setError(error.message || 'No se pudo restablecer la contraseña.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div
      style={{
        backgroundImage: 'url("/Fondoregistro.jpeg")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        minHeight: '100vh',
        fontFamily: "'Poppins', sans-serif"
      }}
    >
      <Container className="py-5">
        <div className="row justify-content-center">
          <div className="col-12 col-md-8 col-lg-5">
            <Card className="border-0 shadow-lg rounded-5 p-4 p-md-5 bg-white bg-opacity-95">
              <div className="text-center mb-4">
                <h3 className="fw-bold mb-1" style={{ color: '#0f2b5c' }}>
                  Restablecer contraseña
                </h3>
                <small className="text-muted">
                  Crea una nueva contraseña para tu cuenta.
                </small>
              </div>

              {error && <Alert variant="danger">{error}</Alert>}

              {!token ? (
                <Button
                  variant="primary"
                  className="rounded-pill fw-bold"
                  style={{ backgroundColor: '#0288d1', borderColor: '#0288d1' }}
                  onClick={() => navigate('/login')}
                >
                  Volver al inicio de sesión
                </Button>
              ) : (
                <Form onSubmit={restablecerContrasena}>
                  <Form.Group className="mb-3">
                    <Form.Label className="small fw-bold text-dark">
                      Nueva contraseña
                    </Form.Label>
                    <Form.Control
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      className="rounded-pill bg-light border-0 py-2 px-3 small"
                      value={contrasena}
                      onChange={(e) => setContrasena(e.target.value)}
                    />
                  </Form.Group>

                  <Form.Group className="mb-4">
                    <Form.Label className="small fw-bold text-dark">
                      Confirmar contraseña
                    </Form.Label>
                    <Form.Control
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      className="rounded-pill bg-light border-0 py-2 px-3 small"
                      value={confirmarContrasena}
                      onChange={(e) => setConfirmarContrasena(e.target.value)}
                    />
                  </Form.Group>

                  <Button
                    type="submit"
                    disabled={enviando}
                    className="w-100 rounded-pill fw-bold border-0"
                    style={{ backgroundColor: '#0288d1' }}
                  >
                    {enviando ? 'Actualizando…' : 'Guardar nueva contraseña'}
                  </Button>
                </Form>
              )}
            </Card>
          </div>
        </div>
      </Container>
    </div>
  );
};
