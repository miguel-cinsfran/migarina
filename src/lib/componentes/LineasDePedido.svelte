<script lang="ts">
	import { tick } from 'svelte';
	import type { LineaDePedido } from '$lib/datos/db';
	import { formatear } from '$lib/dominio/dinero';
	import { interpretarEntero, interpretarMonto } from '$lib/dominio/entrada';
	import { nombreDeLinea } from '$lib/dominio/presentaciones';
	import type { Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';
	import ListaEditable from './ListaEditable.svelte';
	import RenglonDeImporte from './RenglonDeImporte.svelte';

	let {
		lineas,
		moneda,
		alCambiar,
		alQuitar,
		alFallar,
		soloLectura = false,
		sinTitulo = false
	}: {
		lineas: LineaDePedido[];
		moneda: Moneda;
		alCambiar?: (id: string, cantidad: number, precioCentavos: number) => void | Promise<void>;
		alQuitar?: (id: string) => void | Promise<void>;
		alFallar?: () => void;
		soloLectura?: boolean;
		sinTitulo?: boolean;
	} = $props();

	let cantidadTexto = $state('');
	let precioTexto = $state('');
	let errorCantidad = $state('');
	let errorPrecio = $state('');

	function textoDe(linea: LineaDePedido) {
		return M.pedidos.linea(
			linea.cantidad,
			nombreDeLinea(linea),
			formatear(linea.precioUnitarioCentavos, moneda),
			formatear(linea.precioUnitarioCentavos * linea.cantidad, moneda)
		);
	}

	function partesDe(linea: LineaDePedido) {
		const precio = formatear(linea.precioUnitarioCentavos, moneda);
		return {
			texto: M.renglones.cantidadYNombre(linea.cantidad, nombreDeLinea(linea)),
			detalle: M.renglones.a(precio),
			importe: {
				valor: formatear(linea.precioUnitarioCentavos * linea.cantidad, moneda)
			}
		};
	}

	function abrir(linea: LineaDePedido) {
		cantidadTexto = String(linea.cantidad);
		precioTexto = String(linea.precioUnitarioCentavos / 10 ** moneda.decimales);
		errorCantidad = '';
		errorPrecio = '';
		return `cantidad-${linea.id}`;
	}

	async function guardar(evento: SubmitEvent, linea: LineaDePedido, cerrar: () => void) {
		evento.preventDefault();
		const cantidad = interpretarEntero(cantidadTexto);
		const precio = interpretarMonto(precioTexto.trim(), moneda.decimales);
		errorCantidad = cantidad === null ? M.pedidos.errorCantidadEntera : '';
		errorPrecio = precio === null ? M.comun.errorPrecioValido : '';
		if (cantidad === null || precio === null) {
			alFallar?.();
			await tick();
			if (errorCantidad) document.getElementById(`cantidad-${linea.id}`)?.focus();
			else document.getElementById(`precio-${linea.id}`)?.focus();
			return;
		}
		await alCambiar?.(linea.id, cantidad, precio);
		errorCantidad = '';
		errorPrecio = '';
		cerrar();
	}
</script>

<section aria-labelledby={sinTitulo ? undefined : 'lineas-de-pedido'}>
	{#if !sinTitulo}
		<h2 id="lineas-de-pedido" tabindex="-1">{M.pedidos.lineasTitulo}</h2>
	{/if}
	{#if lineas.length === 0}
		<p>{M.pedidos.lineasVacias}</p>
	{:else if soloLectura}
		<ul class="bloque">
			{#each lineas as linea (linea.id)}
				<li>
					<RenglonDeImporte
						etiqueta={M.fichaDePedido.lineaSinTotal(
							linea.cantidad,
							nombreDeLinea(linea),
							formatear(linea.precioUnitarioCentavos, moneda)
						)}
						importe={formatear(linea.precioUnitarioCentavos * linea.cantidad, moneda)}
						texto={textoDe(linea)}
					/>
				</li>
			{/each}
		</ul>
	{:else}
		<ListaEditable
			elementos={lineas}
			{textoDe}
			{partesDe}
			nombreQuitar={(linea) => M.pedidos.quitarDe(nombreDeLinea(linea))}
			alAbrir={abrir}
			alQuitar={(linea) => alQuitar?.(linea.id)}
			alVacia={() => document.getElementById('lineas-de-pedido')?.focus()}
		>
			{#snippet formulario(linea, cancelar, cerrar)}
				<form novalidate onsubmit={(evento) => guardar(evento, linea, cerrar)}>
					<CampoNumerico
						etiqueta={M.pedidos.etiquetaCantidad}
						identificador={`cantidad-${linea.id}`}
						teclado="entero"
						bind:valor={cantidadTexto}
						mensajeError={errorCantidad}
					/>
					<CampoNumerico
						etiqueta={M.pedidos.etiquetaPrecioUnitario}
						identificador={`precio-${linea.id}`}
						teclado="decimal"
						bind:valor={precioTexto}
						mensajeError={errorPrecio}
					/>
					<div class="fila-de-botones">
						<button type="button" class="boton-secundario" onclick={cancelar}
							>{M.comun.botonCancelar}</button
						>
						<button type="submit" class="boton-principal">{M.pedidos.botonGuardar}</button>
					</div>
				</form>
			{/snippet}
		</ListaEditable>
	{/if}
</section>

<style>
	section {
		display: grid;
		gap: 0.75rem;
	}
	h2,
	p,
	ul {
		margin: 0;
	}
	li {
		display: grid;
		gap: 0.6rem;
		padding: 0.7rem 0.9rem;
		line-height: 1.45;
	}
</style>
