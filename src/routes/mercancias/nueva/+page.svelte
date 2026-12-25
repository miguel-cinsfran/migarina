<script lang="ts">
	import { onMount } from 'svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeCompra, {
		type DatosDelFormulario
	} from '$lib/componentes/FormularioDeCompra.svelte';
	import {
		crearMercanciaConCompra,
		listarMercanciasConCosto,
		obtenerAjustes
	} from '$lib/datos/consultas';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	let ajustes = $state<Awaited<ReturnType<typeof obtenerAjustes>> | null>(null);

	onMount(async () => {
		ajustes = await obtenerAjustes();
	});

	async function guardarNueva(datos: DatosDelFormulario) {
		const id = await crearMercanciaConCompra(undefined, {
			nombre: datos.nombre,
			recargoPorciento: null,
			cantidad: datos.cantidad,
			precioUnitarioCentavos: datos.precioUnitarioCentavos,
			gastos: datos.gastos
		});
		const mercancias = await listarMercanciasConCosto();
		const mercancia = mercancias.find((item) => item.id === id)!;
		sonido.reproducir('guardado');
		return M.mercancias.anuncioGuardada(
			mercancia.nombre,
			formatear(aCentavos(mercancia.costoUnitarioCc!), ajustes!.moneda),
			formatear(mercancia.precioVentaCentavos!, ajustes!.moneda)
		);
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.mercancias.formMercanciaTitulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/mercancias" seccion={M.barra.nombres.mercancias} />
	<h1 tabindex="-1">{M.mercancias.formMercanciaTitulo}</h1>
	{#if ajustes}
		<FormularioDeCompra
			moneda={ajustes.moneda}
			mostrarTitulo={false}
			borrador="mercancia-nueva"
			onGuardado={guardarNueva}
			alFallar={() => sonido.reproducir('error')}
		/>
	{:else}
		<p>{M.mercancias.cargando}</p>
	{/if}
</div>
