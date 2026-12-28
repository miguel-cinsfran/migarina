<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { formatear } from '$lib/dominio/dinero';
	import { interpretarEntero, interpretarMonto } from '$lib/dominio/entrada';
	import type { Moneda, Presentacion, PresentacionDeLinea } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';
	import Mas from './iconos/Mas.svelte';

	export type ProductoParaPedido = {
		id: string;
		nombre: string;
		precioSugeridoCentavos?: number | null;
		presentaciones?: Presentacion[];
	};

	let {
		recetas,
		mercancias,
		moneda,
		alAgregar,
		alFallar,
		titulo = M.pedidos.agregarTitulo,
		textoBoton = M.pedidos.botonAgregar
	}: {
		recetas: ProductoParaPedido[];
		mercancias: ProductoParaPedido[];
		moneda: Moneda;
		alAgregar: (
			tipo: 'receta' | 'mercancia',
			refId: string,
			cantidad: number,
			precioCentavos?: number,
			presentacion?: PresentacionDeLinea
		) => void | Promise<void>;
		alFallar?: () => void;
		titulo?: string;
		textoBoton?: string;
	} = $props();

	let producto = $state('');
	let cantidad = $state('');
	let precio = $state('');
	let errores = $state<Record<string, string>>({});
	let guardando = $state(false);
	let referenciaProducto = $state<HTMLSelectElement>();
	let quieto = $state(false);
	let pausa: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(pausa));

	const ayudaPrecioId = 'precio-de-pedido-ayuda';

	let presentacion = $derived.by(() => {
		const [tipo, refId, presentacionId] = producto.split(':');
		if (tipo !== 'receta' || !presentacionId) return undefined;
		const hallada = recetas
			.find((item) => item.id === refId)
			?.presentaciones?.find((item) => item.id === presentacionId);
		return hallada ? { id: hallada.id, nombre: hallada.nombre, piezas: hallada.piezas } : undefined;
	});

	let precioSugerido = $derived.by(() => {
		const [tipo, refId] = producto.split(':');
		if (tipo === 'receta') {
			const receta = recetas.find((item) => item.id === refId);
			return presentacion
				? receta?.presentaciones?.find((item) => item.id === presentacion.id)?.precioCentavos
				: receta?.precioSugeridoCentavos;
		}
		return tipo === 'mercancia'
			? mercancias.find((item) => item.id === refId)?.precioSugeridoCentavos
			: undefined;
	});
	let ayudaPrecio = $derived(
		typeof precioSugerido === 'number'
			? M.pedidos.ayudaPrecioSugerido(formatear(precioSugerido, moneda))
			: precioSugerido === null
				? M.pedidos.ayudaPrecioSinSugerido
				: M.pedidos.ayudaPrecio
	);

	// Los errores empujan el botón hacia abajo: sin esta pausa, un segundo toque
	// rápido en el mismo lugar cae en el campo del precio.
	function ignorarToques() {
		quieto = true;
		clearTimeout(pausa);
		pausa = setTimeout(() => (quieto = false), 400);
	}

	async function agregar(evento: SubmitEvent) {
		evento.preventDefault();
		if (guardando) return;
		const nuevos: Record<string, string> = {};
		const cantidadInterpretada = interpretarEntero(cantidad);
		const textoPrecio = precio.trim();
		const precioInterpretado =
			textoPrecio === '' ? undefined : interpretarMonto(textoPrecio, moneda.decimales);
		if (!producto) nuevos.producto = M.pedidos.eligeProducto;
		if (cantidadInterpretada === null) nuevos.cantidad = M.pedidos.errorCantidadEntera;
		if (precioInterpretado === null) nuevos.precio = M.comun.errorPrecioValido;
		else if (precioInterpretado === undefined && precioSugerido === null)
			nuevos.precio = M.pedidos.errorPrecioRequerido;
		errores = nuevos;
		if (Object.keys(nuevos).length > 0 || cantidadInterpretada === null) {
			ignorarToques();
			alFallar?.();
			await tick();
			if (errores.producto) referenciaProducto?.focus();
			else if (errores.cantidad) document.getElementById('cantidad-de-pedido')?.focus();
			else document.getElementById('precio-de-pedido')?.focus();
			return;
		}
		if (precioInterpretado === null) return;
		const [tipo, refId] = producto.split(':') as ['receta' | 'mercancia', string];
		guardando = true;
		try {
			if (presentacion)
				await alAgregar(
					tipo,
					refId,
					cantidadInterpretada as number,
					precioInterpretado,
					presentacion
				);
			else await alAgregar(tipo, refId, cantidadInterpretada as number, precioInterpretado);
		} catch {
			errores = { producto: M.pedidos.errorAgregar };
			ignorarToques();
			alFallar?.();
			await tick();
			referenciaProducto?.focus();
			return;
		} finally {
			guardando = false;
		}
		producto = '';
		cantidad = '';
		precio = '';
		errores = {};
		await tick();
		referenciaProducto?.focus();
	}
</script>

<section aria-labelledby={titulo ? 'agregar-al-pedido' : undefined}>
	{#if titulo}
		<h2 id="agregar-al-pedido">{titulo}</h2>
	{/if}
	{#if recetas.length === 0 && mercancias.length === 0}
		<p>{M.pedidos.sinProductos}</p>
	{:else}
		<form class:quieto novalidate onsubmit={agregar} aria-label={titulo ? undefined : textoBoton}>
			<div class="campo">
				<label for="producto-de-pedido" id="producto-de-pedido-etiqueta" aria-hidden="true"
					>{M.pedidos.etiquetaProducto}</label
				>
				<select
					bind:this={referenciaProducto}
					id="producto-de-pedido"
					bind:value={producto}
					aria-labelledby="producto-de-pedido-etiqueta"
					aria-invalid={errores.producto ? 'true' : undefined}
					aria-describedby={errores.producto ? 'producto-de-pedido-error' : undefined}
				>
					<option value="">{M.pedidos.eligeProducto}</option>
					{#if recetas.length > 0}
						<optgroup label={M.pedidos.grupoRecetas}>
							{#each recetas as receta (receta.id)}
								<option value={`receta:${receta.id}`}>{receta.nombre}</option>
								{#each receta.presentaciones ?? [] as item (item.id)}
									<option value={`receta:${receta.id}:${item.id}`}
										>{M.presentaciones.opcionDeProducto(receta.nombre, item.nombre)}</option
									>
								{/each}
							{/each}
						</optgroup>
					{/if}
					{#if mercancias.length > 0}
						<optgroup label={M.pedidos.grupoMercancias}>
							{#each mercancias as mercancia (mercancia.id)}
								<option value={`mercancia:${mercancia.id}`}>{mercancia.nombre}</option>
							{/each}
						</optgroup>
					{/if}
				</select>
				{#if errores.producto}<p id="producto-de-pedido-error" class="error">
						{errores.producto}
					</p>{/if}
			</div>
			<CampoNumerico
				etiqueta={M.pedidos.etiquetaCantidad}
				identificador="cantidad-de-pedido"
				teclado="entero"
				bind:valor={cantidad}
				mensajeError={errores.cantidad ?? ''}
			/>
			<div class="campo">
				<label for="precio-de-pedido" id="precio-de-pedido-etiqueta" aria-hidden="true"
					>{M.pedidos.etiquetaPrecioOpcional}</label
				>
				<input
					id="precio-de-pedido"
					type="text"
					inputmode="decimal"
					bind:value={precio}
					aria-labelledby="precio-de-pedido-etiqueta"
					aria-invalid={errores.precio ? 'true' : undefined}
					aria-describedby={errores.precio
						? [ayudaPrecioId, 'precio-de-pedido-error'].join(' ')
						: ayudaPrecioId}
				/>
				{#if errores.precio}<p id="precio-de-pedido-error" class="error">{errores.precio}</p>{/if}
				<p id={ayudaPrecioId} class="ayuda" aria-hidden="true">{ayudaPrecio}</p>
			</div>
			<button type="submit" class="boton-principal" disabled={guardando}
				><Mas tamano="1.25em" />{textoBoton}</button
			>
		</form>
	{/if}
</section>

<style>
	section,
	form,
	.campo {
		display: grid;
	}
	section {
		gap: 0.75rem;
	}
	form {
		gap: 1rem;
	}
	.campo {
		gap: 0.35rem;
	}
	.quieto {
		pointer-events: none;
	}
	h2,
	p {
		margin: 0;
	}
	label {
		font-weight: 600;
	}
	select,
	input {
		min-height: 44px;
		font: inherit;
	}
	select,
	input {
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}
	.error {
		color: var(--color-error);
	}
	.ayuda {
		color: var(--color-text-secondary);
	}
</style>
