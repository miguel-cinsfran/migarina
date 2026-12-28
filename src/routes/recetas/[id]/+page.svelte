<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada, hayLlegadaPendiente } from '$lib/a11y/foco';
	import Blonda from '$lib/componentes/Blonda.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import ConfirmarEliminacion from '$lib/componentes/ConfirmarEliminacion.svelte';
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import PrecioDestacado from '$lib/componentes/PrecioDestacado.svelte';
	import Calculadora from '$lib/componentes/iconos/Calculadora.svelte';
	import Caja from '$lib/componentes/iconos/Caja.svelte';
	import Etiqueta from '$lib/componentes/iconos/Etiqueta.svelte';
	import Huevo from '$lib/componentes/iconos/Huevo.svelte';
	import Lapiz from '$lib/componentes/iconos/Lapiz.svelte';
	import ListaNumerada from '$lib/componentes/iconos/ListaNumerada.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import Olla from '$lib/componentes/iconos/Olla.svelte';
	import Regalo from '$lib/componentes/iconos/Regalo.svelte';
	import {
		costoDeReceta,
		duplicarReceta,
		eliminarReceta,
		listarDecoracionesDeReceta,
		listarGastosDeReceta,
		listarLineas,
		listarRecetasConPrecio,
		obtenerAjustes,
		obtenerReceta,
		recetasQueUsanReceta
	} from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import { dibujoDeNombre } from '$lib/dominio/dibujos';
	import { faltantesDeCosto } from '$lib/dominio/faltantes-de-costo';
	import { pasosDePreparacion } from '$lib/dominio/recetario';
	import { irAtras } from '$lib/navegacion/volver';
	import { sonido } from '$lib/sonido/sonido';
	import { M, textoDeGanancia } from '$lib/mensajes/ui';

	const id = page.params.id ?? '';
	const ajustes = enVivo('ajustes', obtenerAjustes);
	const recetasVivas = enVivo('recetas', listarRecetasConPrecio);
	const fichaViva = enVivo(`ficha-receta-${id}`, async () => {
		const receta = await obtenerReceta(undefined, id);
		if (!receta) return null;
		const [lineas, gastos, resumen, decoraciones] = await Promise.all([
			listarLineas(undefined, id),
			listarGastosDeReceta(undefined, id),
			costoDeReceta(undefined, id),
			listarDecoracionesDeReceta(undefined, id)
		]);
		return { receta, lineas, gastos, resumen, decoraciones };
	});

	let ficha = $derived(fichaViva.valor);
	let receta = $derived(
		ficha === undefined ? recetasVivas.valor?.find((item) => item.id === id) : ficha?.receta
	);
	let moneda = $derived(ajustes.valor?.moneda);
	let noEncontrada = $derived(!id || ficha === null);
	let lineas = $derived(ficha?.lineas ?? []);
	let gastos = $derived(ficha?.gastos ?? []);
	let resumen = $derived(ficha?.resumen);
	let gananciaMostrada = $derived(
		resumen && moneda && resumen.precioPiezaCentavos !== null && resumen.gananciaPiezaCc !== null
			? textoDeGanancia(resumen.precioPiezaCentavos, resumen.gananciaPiezaCc, moneda)
			: null
	);
	let decoraciones = $derived(ficha?.decoraciones ?? []);
	let pasos = $derived(pasosDePreparacion(receta?.preparacion ?? ''));
	let focoPuesto = false;
	let duplicando = $state(false);

	function importeDe(centavosCc: number): string {
		return moneda ? formatear(aCentavos(centavosCc), moneda) : '';
	}

	let valorIngredientes = $derived(
		M.recetas.valorFilaIngredientes(lineas.length, resumen ? importeDe(resumen.ingredientesCc) : '')
	);
	let valorPreparacion = $derived(M.recetas.valorFilaPreparacion(pasos.length));
	let valorExtras = $derived(
		M.recetas.valorFilaExtras(
			gastos.length + decoraciones.length,
			resumen && moneda
				? formatear(aCentavos(resumen.gastosCc + resumen.decoracionesCc), moneda)
				: ''
		)
	);
	let valorCostos = $derived(
		receta?.soloDentro
			? M.soloDentro.valorFilaCostos(
					resumen && resumen.costoPiezaConocidoCc !== null ? importeDe(resumen.totalCc) : '',
					Boolean(resumen?.faltantes.length)
				)
			: M.recetas.valorFilaCostos(
					lineas.length > 0 && resumen && resumen.costoPiezaConocidoCc !== null
						? importeDe(resumen.costoPiezaConocidoCc)
						: '',
					Boolean(resumen?.faltantes.length)
				)
	);
	let valorPrecio = $derived(
		receta
			? receta.precioFijoCentavos !== undefined && moneda
				? M.comun.valorFilaPrecioFijo(formatear(receta.precioFijoCentavos, moneda))
				: M.comun.valorFilaConRecargo(receta.recargoPorciento)
			: ''
	);

	$effect(() => {
		if (focoPuesto || !(receta || noEncontrada)) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	$effect(() => {
		if (!ficha || !hayLlegadaPendiente()) return;
		void tick().then(() => enfocarLlegada());
	});

	async function duplicar() {
		if (duplicando || !receta) return;
		duplicando = true;
		let copia: string;
		try {
			copia = await duplicarReceta(undefined, id, M.recetas.nombreDeCopia(receta.nombre));
		} catch {
			avisar(M.recetas.errorDuplicar, 'error');
			sonido.reproducir('error');
			return;
		} finally {
			duplicando = false;
		}
		sonido.reproducir('duplicado');
		avisar(M.recetas.duplicada);
		await goto(resolve(`/recetas/${copia}` as '/recetas'));
	}

	async function eliminar() {
		await eliminarReceta(undefined, id);
		sonido.reproducir('eliminado');
		await irAtras('/recetas', M.barra.nombres.recetas);
	}
</script>

<svelte:head><title>{receta?.nombre ?? M.recetas.detalleTituloDefecto}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/recetas" seccion={M.barra.nombres.recetas} />
	{#if noEncontrada}
		<h1 tabindex="-1">{M.recetas.noEncontradaTitulo}</h1>
		<p>{M.recetas.noEncontradaTexto}</p>
	{:else if receta}
		<h1 tabindex="-1">{receta.nombre}</h1>
		<div class="portada">
			<div class="datos">
				<p>
					{receta.soloDentro && receta.rinde
						? M.soloDentro.rinde(receta.rinde.cantidad, receta.rinde.unidad)
						: M.recetas.rinde(receta.piezas)}
				</p>
				{#if receta.rinde && !receta.soloDentro}
					<p>{M.recetasDentro.rindeMedida(receta.rinde.cantidad, receta.rinde.unidad)}</p>
				{/if}
				{#if resumen && moneda}
					{#if receta.soloDentro}
						{#if resumen.costoPiezaConocidoCc !== null}
							<p class="cifra">
								{M.soloDentro.costoTanda(formatear(aCentavos(resumen.totalCc), moneda))}
							</p>
						{:else if lineas.length === 0}
							<p class="aviso">{M.soloDentro.resumenVacio}</p>
						{:else}
							<p class="aviso">
								{M.recetas.resumenIncompleto(faltantesDeCosto(lineas, resumen.faltantes))}
							</p>
						{/if}
					{:else if lineas.length === 0}
						{#if resumen.precioPiezaCentavos !== null}
							<div class="grupo-de-precio">
								<PrecioDestacado
									etiqueta={M.recetas.resumenEtiquetaPrecio}
									importe={formatear(resumen.precioPiezaCentavos, moneda)}
								/>
							</div>
						{/if}
						<p class="aviso">{M.recetas.resumenVacio}</p>
					{:else}
						{#if resumen.precioPiezaCentavos !== null}
							<div class="grupo-de-precio">
								<PrecioDestacado
									etiqueta={M.recetas.resumenEtiquetaPrecio}
									importe={formatear(resumen.precioPiezaCentavos, moneda)}
								/>
								{#if gananciaMostrada !== null}
									<p class="ganancia cifra">{gananciaMostrada}</p>
								{/if}
							</div>
						{/if}
						{#if resumen.faltantes.length > 0}
							<p class="aviso">
								{M.recetas.resumenIncompleto(faltantesDeCosto(lineas, resumen.faltantes))}
							</p>
						{/if}
					{/if}
				{/if}
			</div>
			<Blonda dibujo={receta.dibujo ?? dibujoDeNombre(receta.nombre)} />
		</div>
		{#if ficha && (lineas.length > 0 || pasos.length > 0)}
			<a
				class="boton-principal"
				href={resolve(`/recetas/${id}/cocinar` as '/recetas')}
				onclick={() => sonido.reproducir('abrir')}
				><Olla tamano="1.25em" />{M.cocina.botonCocinar}</a
			>
		{/if}
		{#if ficha}
			<ul class="bloque">
				<li>
					<FilaDeAjuste
						titulo={M.recetas.verIngredientesTitulo}
						valor={valorIngredientes}
						icono={Huevo}
						destino={`/recetas/${id}/ingredientes`}
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.recetas.verPreparacionTitulo}
						valor={valorPreparacion}
						icono={ListaNumerada}
						destino={`/recetas/${id}/preparacion`}
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.recetas.extrasTitulo}
						valor={valorExtras}
						icono={Regalo}
						destino={`/recetas/${id}/extras`}
					/>
				</li>
				{#if !receta.soloDentro}
					<li>
						<FilaDeAjuste
							titulo={M.comun.etiquetaPrecioDeVenta}
							valor={valorPrecio}
							icono={Etiqueta}
							destino={`/recetas/${id}/precio`}
						/>
					</li>
					<li>
						<FilaDeAjuste
							titulo={M.presentaciones.etiquetaTitulo}
							valor={M.presentaciones.valorFila(
								receta.presentaciones?.length ?? 0,
								receta.presentaciones?.[0]?.nombre
							)}
							icono={Caja}
							destino={`/recetas/${id}/presentaciones`}
						/>
					</li>
				{/if}
				<li>
					<FilaDeAjuste
						titulo={M.recetas.resumenTitulo}
						valor={valorCostos}
						icono={Calculadora}
						destino={`/recetas/${id}/costos`}
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.recetas.datosTitulo}
						valor={receta.soloDentro ? M.soloDentro.valorFilaDatos : M.recetas.valorFilaDatos}
						icono={Lapiz}
						destino={`/recetas/${id}/editar`}
					/>
				</li>
			</ul>
			<button
				type="button"
				class="boton-secundario"
				disabled={duplicando ? true : undefined}
				onclick={duplicar}><Mas tamano="1.25em" />{M.recetas.botonDuplicar}</button
			>
			<ConfirmarEliminacion
				etiqueta={M.recetas.eliminarEtiqueta}
				pregunta={M.recetas.eliminarPregunta(receta.nombre)}
				verificar={async () => {
					const usadaPor = await recetasQueUsanReceta(undefined, id);
					return usadaPor.length > 0 ? M.recetasDentro.errorBorrarReceta(usadaPor) : null;
				}}
				onEliminar={eliminar}
			/>
		{/if}
	{/if}
</div>

<style>
	h1,
	p,
	ul {
		margin: 0;
	}
	li {
		min-width: 0;
	}
	.portada {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
	}
	.datos {
		display: grid;
		gap: 0.9rem;
		flex: 1 1 12rem;
		min-width: min-content;
	}
	.ganancia {
		color: var(--color-text-secondary);
	}
	.aviso {
		color: var(--color-aviso);
	}
</style>
