import { db as basePredeterminada, type BaseDeDatos } from '../db';
import { idNuevo, NombreRepetido, porTurno, verificarNombre } from './comun';
import { agregarGastoDeReceta, agregarLinea, listarGastosDeReceta } from './recetas';

export async function duplicarReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string,
	nombre: string,
	ahora = Date.now()
): Promise<string> {
	return base.transaction(
		'rw',
		base.recetas,
		base.lineasDeReceta,
		base.gastosDeReceta,
		base.decoracionesDeReceta,
		async () => {
			const receta = await base.recetas.get(recetaId);
			if (!receta) throw new Error(`No existe la receta ${recetaId}`);
			let nombreLibre = nombre;
			let intento = 2;
			while (true) {
				try {
					await verificarNombre(base.recetas, nombreLibre);
					break;
				} catch (error) {
					if (!(error instanceof NombreRepetido)) throw error;
					nombreLibre = `${nombre} ${intento++}`;
				}
			}
			const id = idNuevo();
			await base.recetas.add({
				id,
				nombre: nombreLibre,
				piezas: receta.piezas,
				recargoPorciento: receta.recargoPorciento,
				...(receta.precioFijoCentavos !== undefined
					? { precioFijoCentavos: receta.precioFijoCentavos }
					: {}),
				...(receta.presentaciones !== undefined
					? {
							presentaciones: receta.presentaciones.map((presentacion) => ({
								...presentacion,
								id: idNuevo()
							}))
						}
					: {}),
				preparacion: receta.preparacion ?? '',
				...(receta.minutosDeTrabajo !== undefined
					? { minutosDeTrabajo: receta.minutosDeTrabajo }
					: {}),
				...(receta.rinde !== undefined ? { rinde: receta.rinde } : {}),
				...(receta.soloDentro ? { soloDentro: true } : {}),
				...(receta.dibujo !== undefined ? { dibujo: receta.dibujo } : {}),
				creadoEn: ahora
			});
			const lineas = (await base.lineasDeReceta.where('recetaId').equals(recetaId).toArray()).sort(
				porTurno
			);
			for (const linea of lineas) {
				await agregarLinea(
					base,
					id,
					linea.ingredienteId,
					linea.cantidad,
					linea.unidad,
					ahora,
					undefined,
					linea.esReceta
				);
			}
			for (const gasto of await listarGastosDeReceta(base, recetaId)) {
				await agregarGastoDeReceta(
					base,
					id,
					gasto.concepto,
					gasto.montoCentavos,
					gasto.cada ?? 'tanda',
					ahora
				);
			}
			for (const marca of await base.decoracionesDeReceta
				.where('recetaId')
				.equals(recetaId)
				.toArray()) {
				await base.decoracionesDeReceta.add({
					id: idNuevo(),
					recetaId: id,
					decoracionId: marca.decoracionId
				});
			}
			return id;
		}
	);
}
