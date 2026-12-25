<script lang="ts">
	import { tick } from 'svelte';
	import { interpretarCantidad, interpretarMonto } from '$lib/dominio/entrada';
	import type { Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';

	let {
		identificador,
		moneda,
		cantidadInicial,
		precioInicial,
		unidad,
		onGuardado,
		onCancelado,
		alFallar,
		escucharAtras = true
	}: {
		identificador: string;
		moneda: Moneda;
		cantidadInicial: number;
		precioInicial?: number;
		unidad: string;
		onGuardado: (precioCentavos: number, cantidadBase: number) => void | Promise<void>;
		onCancelado: () => void;
		alFallar?: () => void;
		escucharAtras?: boolean;
	} = $props();

	let precio = $state('');
	let cantidad = $state('');
	let errores = $state<Record<string, string>>({});
	let guardando = $state(false);
	let arranqueAplicado = false;

	const idTitulo = $derived(`${identificador}-titulo`);
	const idPrecio = $derived(`precio-${identificador}`);
	const idCantidad = $derived(`cantidad-${identificador}`);

	// El identificador se lee ANTES del await: despues de esperar, el
	// componente puede estar destruido, y leer ahi un valor derivado devuelve
	// algo viejo. Svelte lo avisa por consola como derived_inert.
	async function enfocar(id: string) {
		await tick();
		document.getElementById(id)?.focus();
	}

	$effect.pre(() => {
		if (arranqueAplicado) return;
		arranqueAplicado = true;
		cantidad = String(cantidadInicial);
		if (precioInicial !== undefined) precio = String(precioInicial / 10 ** moneda.decimales);
	});

	$effect(() => {
		void enfocar(idPrecio);
	});

	// El formulario ya está abierto: el atrás del teléfono cancela igual que Cancelar.
	$effect(() => {
		if (!escucharAtras) return;
		function alVolver(evento: Event) {
			evento.preventDefault();
			onCancelado();
		}
		window.addEventListener('volveratras', alVolver);
		return () => window.removeEventListener('volveratras', alVolver);
	});

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const nuevos: Record<string, string> = {};
		const precioCentavos = interpretarMonto(precio, moneda.decimales);
		const cantidadBase = interpretarCantidad(cantidad);
		if (precioCentavos === null) nuevos.precio = M.comun.errorPrecioValido;
		if (cantidadBase === null) nuevos.cantidad = M.comun.errorCantidadPositiva;
		errores = nuevos;
		if (precioCentavos === null || cantidadBase === null) {
			alFallar?.();
			await enfocar(nuevos.precio ? idPrecio : idCantidad);
			return;
		}

		guardando = true;
		try {
			await onGuardado(precioCentavos, cantidadBase);
		} finally {
			guardando = false;
		}
	}
</script>

<form novalidate onsubmit={guardar} aria-labelledby={idTitulo}>
	<h2 id={idTitulo}>{M.ingredientes.anotarTitulo}</h2>
	<div class="campos">
		<CampoNumerico
			etiqueta={M.ingredientes.etiquetaPrecio}
			identificador={idPrecio}
			teclado="decimal"
			bind:valor={precio}
			mensajeError={errores.precio ?? ''}
		/>
		<CampoNumerico
			etiqueta={M.ingredientes.etiquetaCantidad(unidad)}
			identificador={idCantidad}
			teclado="decimal"
			bind:valor={cantidad}
			mensajeError={errores.cantidad ?? ''}
		/>
	</div>
	<div class="fila-de-botones">
		<button type="button" class="boton-secundario" onclick={onCancelado}
			>{M.comun.botonCancelar}</button
		>
		<button type="submit" class="boton-principal" disabled={guardando}
			>{M.ingredientes.botonGuardarPrecio}</button
		>
	</div>
</form>

<style>
	form,
	.campos {
		display: grid;
		gap: 0.75rem;
	}

	h2 {
		margin: 0;
	}

	button:disabled {
		cursor: wait;
		opacity: 0.7;
	}
</style>
