<script lang="ts">
	import { tick } from 'svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { BorradorDeFormulario } from '$lib/borradores/borrador-de-formulario.svelte';
	import type { CamposDeBorrador } from '$lib/borradores/borrador';
	import { interpretarCantidad, interpretarMonto } from '$lib/dominio/entrada';
	import type { GastoDeCompra, Moneda } from '$lib/dominio/tipos';
	import { guardarConNombre } from '$lib/interfaz/guardar-con-nombre';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import AvisoDeBorrador from './AvisoDeBorrador.svelte';
	import CampoNumerico from './CampoNumerico.svelte';
	import Equis from './iconos/Equis.svelte';
	import Mas from './iconos/Mas.svelte';

	export type GastoDelFormulario = { concepto: string; montoCentavos: number };
	export type DatosDelFormulario = {
		nombre: string;
		cantidad: number;
		precioUnitarioCentavos: number;
		gastos: GastoDelFormulario[];
	};

	let {
		moneda,
		identificador = 'compra',
		nombreInicial = '',
		cantidadInicial,
		precioUnitarioInicial,
		gastosIniciales,
		ocultarNombre = false,
		mostrarTitulo = true,
		onGuardado,
		onCancelado,
		alFallar,
		escucharAtras = true,
		borrador
	}: {
		moneda: Moneda;
		identificador?: string;
		nombreInicial?: string;
		cantidadInicial?: number;
		precioUnitarioInicial?: number;
		gastosIniciales?: GastoDeCompra[];
		ocultarNombre?: boolean;
		mostrarTitulo?: boolean;
		onGuardado: (datos: DatosDelFormulario) => void | string | Promise<void | string>;
		onCancelado?: () => void;
		alFallar?: () => void;
		escucharAtras?: boolean;
		borrador?: string;
	} = $props();

	let nombre = $state('');
	let cantidad = $state('');
	let precio = $state('');
	let gastos = $state<{ concepto: string; monto: string }[]>([{ concepto: '', monto: '' }]);
	let errores = $state<Record<string, string>>({});
	let botonesQuitar: Record<number, HTMLButtonElement | undefined> = $state({});
	let botonAgregar: HTMLButtonElement;
	let arranqueAplicado = false;

	$effect(() => {
		if (nombreInicial && !nombre) nombre = nombreInicial;
	});

	function gastosEnTexto(lista: { concepto: string; monto: string }[]): string {
		return JSON.stringify(lista.map((gasto) => [gasto.concepto, gasto.monto]));
	}

	function gastosDeTexto(texto: string | undefined): { concepto: string; monto: string }[] {
		if (texto === undefined) return [{ concepto: '', monto: '' }];
		try {
			const crudo: unknown = JSON.parse(texto);
			if (!Array.isArray(crudo) || crudo.length === 0) return [{ concepto: '', monto: '' }];
			const gastos = crudo.map((entrada) =>
				Array.isArray(entrada) &&
				entrada.length === 2 &&
				typeof entrada[0] === 'string' &&
				typeof entrada[1] === 'string'
					? { concepto: entrada[0], monto: entrada[1] }
					: null
			);
			if (gastos.some((gasto) => gasto === null)) return [{ concepto: '', monto: '' }];
			return gastos as { concepto: string; monto: string }[];
		} catch {
			return [{ concepto: '', monto: '' }];
		}
	}

	const borradorDeFormulario = new BorradorDeFormulario({
		nombre: () => borrador,
		leer: () => ({
			nombre,
			cantidad,
			precio,
			gastos: gastosEnTexto(gastos)
		}),
		escribir: (campos: CamposDeBorrador) => {
			nombre = campos.nombre ?? '';
			cantidad = campos.cantidad ?? '';
			precio = campos.precio ?? '';
			gastos = gastosDeTexto(campos.gastos);
		}
	});

	// El arranque se toma una sola vez: despues el formulario es dueño de sus campos.
	$effect.pre(() => {
		if (arranqueAplicado) return;
		arranqueAplicado = true;
		borradorDeFormulario.iniciar();
		if (borradorDeFormulario.recuperado) return;
		if (cantidadInicial === undefined && precioUnitarioInicial === undefined && !gastosIniciales)
			return;
		if (cantidadInicial !== undefined) cantidad = String(cantidadInicial);
		if (precioUnitarioInicial !== undefined)
			precio = String(precioUnitarioInicial / 10 ** moneda.decimales);
		if (gastosIniciales && gastosIniciales.length > 0)
			gastos = gastosIniciales.map((gasto) => ({
				concepto: gasto.concepto,
				monto: String(gasto.montoCentavos / 10 ** moneda.decimales)
			}));
	});

	function empezarDeCero() {
		errores = {};
		void borradorDeFormulario.empezarDeCero(() => {
			document.getElementById(ocultarNombre ? id('cantidad') : id('nombre'))?.focus();
		});
	}

	$effect(() => {
		if (!onCancelado || !escucharAtras) return;
		function alVolver(evento: Event) {
			evento.preventDefault();
			onCancelado?.();
		}
		window.addEventListener('volveratras', alVolver);
		return () => window.removeEventListener('volveratras', alVolver);
	});

	const id = (parte: string, indice?: number) =>
		indice === undefined ? `${identificador}-${parte}` : `${identificador}-${parte}-${indice}`;

	// El nombre accesible sin h2 es el mismo titulo que se dibujaria.
	let titulo = $derived(
		ocultarNombre ? M.mercancias.anotarCompra : M.mercancias.formMercanciaTitulo
	);

	function validar(): DatosDelFormulario | null {
		const nuevos: Record<string, string> = {};
		const cantidadInterpretada = interpretarCantidad(cantidad);
		const precioInterpretado = interpretarMonto(precio, moneda.decimales);
		if (!ocultarNombre && !nombre.trim()) nuevos.nombre = M.mercancias.errorNombre;
		if (cantidadInterpretada === null || !Number.isInteger(cantidadInterpretada))
			nuevos.cantidad = M.mercancias.errorCantidad;
		if (precioInterpretado === null) nuevos.precio = M.comun.errorPrecioValido;
		const gastosInterpretados: GastoDelFormulario[] = [];
		gastos.forEach((gasto, indice) => {
			// Un renglon vacio del todo se ignora: quien toca Agregar gasto sin
			// querer no tiene que quedar trabado sin poder guardar.
			if (!gasto.concepto.trim() && !gasto.monto.trim()) return;
			if (!gasto.concepto.trim()) nuevos[`concepto-${indice}`] = M.comun.errorConceptoGasto;
			const monto = interpretarMonto(gasto.monto, moneda.decimales);
			if (monto === null) nuevos[`monto-${indice}`] = M.mercancias.errorMonto;
			if (gasto.concepto.trim() && monto !== null)
				gastosInterpretados.push({ concepto: gasto.concepto.trim(), montoCentavos: monto });
		});
		errores = nuevos;
		if (
			Object.keys(nuevos).length > 0 ||
			cantidadInterpretada === null ||
			!Number.isInteger(cantidadInterpretada) ||
			precioInterpretado === null
		)
			return null;
		return {
			nombre: nombre.trim(),
			cantidad: cantidadInterpretada,
			precioUnitarioCentavos: precioInterpretado,
			gastos: gastosInterpretados
		};
	}

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const datos = validar();
		if (!datos) {
			alFallar?.();
			await tick();
			const primerError = Object.keys(errores)[0];
			const partes = primerError?.split('-') ?? [];
			const elemento =
				partes.length > 1 ? id(partes[0], Number(partes[1])) : id(partes[0] ?? 'nombre');
			document.getElementById(elemento)?.focus();
			return;
		}
		let mensaje: string | void = undefined;
		if (
			await guardarConNombre(async () => {
				mensaje = await onGuardado(datos);
			})
		) {
			errores.nombre = M.comun.errorNombreRepetido;
			alFallar?.();
			await tick();
			document.getElementById(id('nombre'))?.focus();
			return;
		}
		avisar(mensaje ?? M.mercancias.compraGuardada);
		cantidad = '';
		precio = '';
		gastos = [{ concepto: '', monto: '' }];
		errores = {};
		void borradorDeFormulario.alGuardar();
	}

	async function agregarGasto() {
		sonido.reproducir('agregado');
		gastos = [...gastos, { concepto: '', monto: '' }];
		await tick();
		document.getElementById(id('concepto', gastos.length - 1))?.focus();
	}

	async function quitarGasto(indice: number) {
		sonido.reproducir('quitado');
		gastos = gastos.filter((_, posicion) => posicion !== indice);
		await tick();
		(botonesQuitar[indice + 1] ?? botonAgregar)?.focus();
	}
</script>

<form
	novalidate
	onsubmit={guardar}
	aria-labelledby={mostrarTitulo ? id('titulo') : undefined}
	aria-label={mostrarTitulo ? undefined : titulo}
>
	{#if mostrarTitulo}<h2 id={id('titulo')}>{titulo}</h2>{/if}
	{#if borradorDeFormulario.recuperado}
		<AvisoDeBorrador onEmpezarDeCero={empezarDeCero} />
	{/if}
	<div class="campos">
		{#if !ocultarNombre}
			<div class="campo">
				<label for={id('nombre')} id={`${id('nombre')}-etiqueta`} aria-hidden="true"
					>{M.mercancias.etiquetaNombreMercancia}</label
				>
				<input
					id={id('nombre')}
					type="text"
					bind:value={nombre}
					aria-labelledby={`${id('nombre')}-etiqueta`}
					aria-invalid={errores.nombre ? 'true' : undefined}
					aria-describedby={errores.nombre ? id('nombre-error') : undefined}
				/>
				{#if errores.nombre}<p id={id('nombre-error')} class="error">{errores.nombre}</p>{/if}
			</div>
		{/if}
		<CampoNumerico
			etiqueta={M.mercancias.etiquetaCantidad}
			identificador={id('cantidad')}
			teclado="entero"
			bind:valor={cantidad}
			mensajeError={errores.cantidad ?? ''}
		/>
		<CampoNumerico
			etiqueta={M.mercancias.etiquetaPrecio}
			identificador={id('precio')}
			teclado="decimal"
			bind:valor={precio}
			mensajeError={errores.precio ?? ''}
		/>
	</div>

	<fieldset>
		<legend>{M.mercancias.gastosViaje}</legend>
		{#each gastos as gasto, indice (indice)}
			<div class="gasto">
				<div class="campo">
					<label
						for={id('concepto', indice)}
						id={`${id('concepto', indice)}-etiqueta`}
						aria-hidden="true">{M.comun.etiquetaConcepto}</label
					>
					<input
						id={id('concepto', indice)}
						type="text"
						bind:value={gasto.concepto}
						aria-labelledby={`${id('concepto', indice)}-etiqueta`}
						aria-invalid={errores[`concepto-${indice}`] ? 'true' : undefined}
						aria-describedby={errores[`concepto-${indice}`]
							? id('concepto-error', indice)
							: undefined}
					/>
					{#if errores[`concepto-${indice}`]}<p id={id('concepto-error', indice)} class="error">
							{errores[`concepto-${indice}`]}
						</p>{/if}
				</div>
				<CampoNumerico
					etiqueta={M.comun.etiquetaMonto}
					identificador={id('monto', indice)}
					teclado="decimal"
					bind:valor={gasto.monto}
					mensajeError={errores[`monto-${indice}`] ?? ''}
				/>
				<button
					bind:this={botonesQuitar[indice]}
					type="button"
					class="boton-secundario"
					aria-label={M.mercancias.quitarGastoDe(gasto.concepto)}
					onclick={() => quitarGasto(indice)}
					><Equis tamano="1.25em" />{M.mercancias.botonQuitarGasto}</button
				>
			</div>
		{/each}
		<button bind:this={botonAgregar} type="button" class="boton-secundario" onclick={agregarGasto}
			><Mas tamano="1.25em" />{M.comun.botonAgregarGasto}</button
		>
	</fieldset>
	{#if onCancelado}
		<div class="fila-de-botones">
			<button type="button" class="boton-secundario" onclick={onCancelado}
				>{M.comun.botonCancelar}</button
			>
			<button type="submit" class="boton-principal">{M.mercancias.botonGuardarCompra}</button>
		</div>
	{:else}
		<button type="submit" class="boton-principal">{M.mercancias.botonGuardarCompra}</button>
	{/if}
</form>

<style>
	form,
	.campos,
	fieldset,
	.gasto {
		display: grid;
		gap: 1rem;
	}
	h2,
	p {
		margin: 0;
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		padding: 0;
		margin-bottom: 0.5rem;
		/* Es título de un grupo de campos: mide como un h2 y no como sus etiquetas. */
		font-size: 1.25rem;
		font-weight: 700;
	}
	label {
		font-weight: 600;
	}
	.campo {
		display: grid;
		gap: 0.35rem;
	}
	input {
		min-height: 44px;
		font: inherit;
	}
	input {
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		transition: border-color 150ms ease;
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}
	.error {
		color: var(--color-error);
	}
</style>
