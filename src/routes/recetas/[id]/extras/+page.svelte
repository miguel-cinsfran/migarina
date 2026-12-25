<script lang="ts">
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import EdicionDeReceta from '$lib/componentes/EdicionDeReceta.svelte';
	import GastosDeReceta from '$lib/componentes/GastosDeReceta.svelte';
	import SeleccionDeDecoraciones from '$lib/componentes/SeleccionDeDecoraciones.svelte';
	import {
		agregarGastoDeReceta,
		cambiarGastoDeReceta,
		eliminarGastoDeReceta,
		listarDecoraciones,
		listarDecoracionesDeReceta,
		listarGastosDeReceta,
		marcarDecoracionDeReceta
	} from '$lib/datos/consultas';
	import type { DecoracionGuardada, GastoDeRecetaGuardado } from '$lib/datos/db';
	import { formatear } from '$lib/dominio/dinero';
	import type { CadaDeGasto, Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let recetaId = $derived(page.params.id ?? '');
	let marco = $state<EdicionDeReceta>();
	let gastos = $state<GastoDeRecetaGuardado[]>([]);
	let decoraciones = $state<DecoracionGuardada[]>([]);
	let marcadas = $state<string[]>([]);

	async function cargar() {
		const [catalogo, usadas, deLaReceta] = await Promise.all([
			listarDecoraciones(),
			listarDecoracionesDeReceta(undefined, recetaId),
			listarGastosDeReceta(undefined, recetaId)
		]);
		decoraciones = catalogo;
		marcadas = usadas.map((item) => item.decoracionId);
		gastos = deLaReceta;
	}

	async function cambiarMarca(decoracionId: string, marcada: boolean) {
		await marcarDecoracionDeReceta(undefined, recetaId, decoracionId, marcada);
		await marco?.recargar();
		const decoracion = decoraciones.find((item) => item.id === decoracionId);
		const precio = marco?.precioParaAnuncio() ?? '';
		avisar(
			marcada
				? M.recetas.anuncioExtraMarcado(decoracion?.nombre ?? '', precio)
				: M.recetas.anuncioExtraQuitado(decoracion?.nombre ?? '', precio)
		);
		sonido.reproducir(marcada ? 'marcado' : 'desmarcado');
	}

	async function agregar(concepto: string, montoCentavos: number, cada: CadaDeGasto) {
		await agregarGastoDeReceta(undefined, recetaId, concepto, montoCentavos, cada);
		await marco?.recargar();
		avisar(M.recetas.anuncioAgregadoExtra(concepto, marco?.precioParaAnuncio() ?? ''));
		sonido.reproducir('agregado');
	}

	async function cambiar(
		gastoId: string,
		concepto: string,
		montoCentavos: number,
		cada: CadaDeGasto,
		moneda: Moneda
	) {
		await cambiarGastoDeReceta(undefined, gastoId, concepto, montoCentavos, cada);
		await marco?.recargar();
		avisar(
			M.recetas.anuncioCambiadoExtra(
				concepto,
				formatear(montoCentavos, moneda),
				marco?.precioParaAnuncio() ?? ''
			)
		);
		sonido.reproducir('guardado');
	}

	async function quitar(gastoId: string) {
		const gasto = gastos.find((item) => item.id === gastoId);
		await eliminarGastoDeReceta(undefined, gastoId);
		await marco?.recargar();
		avisar(M.recetas.anuncioQuitadoExtra(gasto?.concepto, marco?.precioParaAnuncio() ?? ''));
		sonido.reproducir('quitado');
	}
</script>

<EdicionDeReceta bind:this={marco} {recetaId} titulo={M.recetas.tituloExtrasDe} alCargar={cargar}>
	{#snippet children({ moneda })}
		<p>{M.recetas.extrasDescripcion}</p>
		<SeleccionDeDecoraciones
			{decoraciones}
			{marcadas}
			{moneda}
			onCambiar={cambiarMarca}
			alFallar={() => sonido.reproducir('error')}
		/>
		<GastosDeReceta
			{gastos}
			{moneda}
			onAgregar={agregar}
			onCambiar={(gastoId, concepto, montoCentavos, cada) =>
				cambiar(gastoId, concepto, montoCentavos, cada, moneda)}
			onQuitar={quitar}
			alFallar={() => sonido.reproducir('error')}
		/>
	{/snippet}
</EdicionDeReceta>

<style>
	p {
		margin: 0;
	}
</style>
