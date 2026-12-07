export const listarTodasLasPaginas = async (listar, nombreColeccion) => {
  const primeraRespuesta = await listar({ pagina: 1, limite: 100 });
  const primeraPagina = primeraRespuesta.data?.data;
  if (!Array.isArray(primeraPagina?.[nombreColeccion])) {
    throw new Error(`El backend devolvió un formato inesperado para ${nombreColeccion}.`);
  }

  const totalPaginas = Number(
    primeraPagina.totalPaginas ??
    primeraPagina.paginacion?.totalPaginas ??
    primeraPagina.totalPages
  );
  if (!Number.isInteger(totalPaginas) || totalPaginas < 0) {
    throw new Error(`El backend devolvió una paginación inválida para ${nombreColeccion}.`);
  }

  const paginasRestantes = await Promise.all(
    Array.from({ length: Math.max(totalPaginas - 1, 0) }, (_, indice) =>
      listar({ pagina: indice + 2, limite: 100 })
    )
  );
  const registrosRestantes = paginasRestantes.flatMap((respuesta) => {
    const registros = respuesta.data?.data?.[nombreColeccion];
    if (!Array.isArray(registros)) {
      throw new Error(`El backend devolvió un formato inesperado para ${nombreColeccion}.`);
    }
    return registros;
  });

  return [...primeraPagina[nombreColeccion], ...registrosRestantes];
};
