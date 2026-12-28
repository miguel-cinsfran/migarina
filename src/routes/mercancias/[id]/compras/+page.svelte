<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeCompra, {
		type DatosDelFormulario
	} from '$lib/componentes/FormularioDeCompra.svelte';
	import ListaEditable from '$lib/componentes/ListaEditable.svelte';
	import {
		cambiarCompra,
		eliminarCompra,
		listarComprasDeMercancia,
		listarMercanciasConCosto,
		obtenerAjustes,
		type CompraDeMercancia
	} from '$lib/datos/consultas';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import type { Moneda } from '$lib/dominio/tipos';
	import { fechaLarga } from '$lib/interfaz/fechas';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const mercanciaId = page.params.id ?? '';

	let nombre = $state<string>();
	let moneda = $state<Moneda>();
	let compras = $state<CompraDeMercancia[]>([]);
	let noEncontrada = $state(false);
	let cargado = $state(false);
	let focoPuesto = false;

	$effect(() => {
		if (focoPuesto || !cargado) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	function textoDeGastos(compra: CompraDeMercancia): string {
		if (compra.gastos.length === 0) return formatear(0, moneda!);
		return compra.gastos
			.map((gasto) => `${gasto.concepto} ${formatear(gasto.montoCentavos, moneda!)}`)
			.join(', ');
	}

	function partesDe(compra: CompraDeMercancia) {
		const precio = formatear(compra.precioUnitarioCentavos, moneda!);
		const base = M.renglones.unidadesAPrecio(compra.cantidad, precio);
		const totalGastos = compra.gastos.reduce((total, gasto) => total + gasto.montoCentavos, 0);
		return {
			texto: M.renglones.fecha(fechaLarga(compra.fecha)),
			detalle:
				compra.gastos.length > 0
					? M.renglones.masGastos(base, formatear(totalGastos, moneda!))
					: base,
			importe: {
				valor: formatear(aCentavos(compra.costoUnitarioCc), moneda!),
				nota: M.renglones.cadaUno
			}
		};
	}

	async function recargar() {
		compras = await listarComprasDeMercancia(undefined, mercanciaId);
	}

	onMount(async () => {
		const [ajustes, mercancias] = await Promise.all([obtenerAjustes(), listarMercanciasConCosto()]);
		moneda = ajustes.moneda;
		const mercancia = mercancias.find((item) => item.id === mercanciaId);
		if (!mercancia) {
			noEncontrada = true;
		} else {
			nombre = mercancia.nombre;
			await recargar();
		}
		cargado = true;
	});
</script>

<svelte:head
	><title
		>{noEncontrada
			? M.mercancias.noEncontradaTitulo
			: M.comun.tituloDe(
					nombre ? M.mercancias.tituloComprasDe(nombre) : M.mercancias.detalleTituloDefecto
				)}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrada}
		<BotonVolver
			destino={`/mercancias/${mercanciaId}`}
			seccion={M.mercancias.detalleTituloDefecto}
		/>
		<h1 tabindex="-1">{M.mercancias.noEncontradaTitulo}</h1>
		<p>{M.mercancias.noEncontradaTexto}</p>
	{:else}
		<BotonVolver
			destino={`/mercancias/${mercanciaId}`}
			seccion={nombre ?? M.mercancias.detalleTituloDefecto}
		/>
		{#if nombre && moneda}
			<h1 id="titulo-compras" tabindex="-1">
				{M.mercancias.tituloComprasDe(nombre)}
			</h1>
			<ListaEditable
				elementos={compras}
				textoDe={(compra) =>
					M.mercancias.fichaCompra(
						fechaLarga(compra.fecha),
						compra.cantidad,
						formatear(compra.precioUnitarioCentavos, moneda!),
						textoDeGastos(compra),
						formatear(aCentavos(compra.costoUnitarioCc), moneda!)
					)}
				{partesDe}
				nombreQuitar={(compra) =>
					M.mercancias.quitarCompraDel(
						fechaLarga(compra.fecha),
						compra.cantidad,
						formatear(compra.precioUnitarioCentavos, moneda!)
					)}
				pregunta={(compra) => M.mercancias.preguntaQuitarCompra(fechaLarga(compra.fecha))}
				alAbrir={(compra) => `compra-${compra.id}-cantidad`}
				alQuitar={async (compra) => {
					await eliminarCompra(undefined, compra.id);
					await recargar();
					avisar(M.mercancias.compraQuitada);
					sonido.reproducir('quitado');
				}}
				alVacia={() => document.getElementById('titulo-compras')?.focus()}
			>
				{#snippet formulario(compra, cancelar, cerrar)}
					<FormularioDeCompra
						identificador={`compra-${compra.id}`}
						ocultarNombre
						mostrarTitulo={false}
						nombreInicial={nombre}
						moneda={moneda!}
						cantidadInicial={compra.cantidad}
						precioUnitarioInicial={compra.precioUnitarioCentavos}
						gastosIniciales={compra.gastos}
						onGuardado={async (datos: DatosDelFormulario) => {
							await cambiarCompra(undefined, compra.id, datos);
							await recargar();
							sonido.reproducir('guardado');
							cerrar();
							return M.mercancias.avisoCompraCorregida;
						}}
						onCancelado={cancelar}
						escucharAtras={false}
						alFallar={() => sonido.reproducir('error')}
					/>
				{/snippet}
			</ListaEditable>
		{:else}
			<p>{M.compras.cargando}</p>
		{/if}
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
