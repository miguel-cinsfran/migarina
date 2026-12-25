<script lang="ts">
	import { tick } from 'svelte';
	import { BorradorDeFormulario } from '$lib/borradores/borrador-de-formulario.svelte';
	import type { CamposDeBorrador } from '$lib/borradores/borrador';
	import type { DatosDeReceta } from '$lib/datos/consultas';
	import { interpretarCantidad, interpretarEntero } from '$lib/dominio/entrada';
	import type { Dibujo } from '$lib/dominio/dibujos';
	import type { UnidadDeRinde } from '$lib/dominio/tipos';
	import { familiaDe } from '$lib/dominio/unidades';
	import { guardarConNombre } from '$lib/interfaz/guardar-con-nombre';
	import { M } from '$lib/mensajes/ui';
	import AvisoDeBorrador from './AvisoDeBorrador.svelte';
	import CampoNumerico from './CampoNumerico.svelte';
	import FilaInterruptor from './FilaInterruptor.svelte';
	import Mas from './iconos/Mas.svelte';

	let {
		onGuardado,
		alFallar,
		inicial,
		mostrarTitulo = true,
		borrador,
		usadaPor = []
	}: {
		onGuardado: (datos: Omit<DatosDeReceta, 'recargoPorciento'>) => void | Promise<void>;
		alFallar?: () => void;
		inicial?: Omit<DatosDeReceta, 'recargoPorciento'>;
		mostrarTitulo?: boolean;
		borrador?: string;
		usadaPor?: string[];
	} = $props();

	let esEdicion = $derived(inicial !== undefined);
	// El nombre accesible sin h2 es el mismo titulo que se dibujaria.
	let titulo = $derived(esEdicion ? M.recetas.formTituloEditar : M.recetas.formTituloAgregar);
	let nombre = $state('');
	let piezas = $state('');
	let rinde = $state('');
	let soloDentro = $state(false);
	let unidadDeRinde = $state<UnidadDeRinde>('g');
	let conRinde = $derived(rinde.trim() !== '');
	let aplicaSoloDentro = $derived(soloDentro && conRinde);
	let minutos = $state('');
	let preparacion = $state('');
	let dibujo = $state<Dibujo | ''>('');
	let errores = $state<Record<string, string>>({});
	let arranqueAplicado = false;
	let referenciaNombre: HTMLInputElement;

	const borradorDeFormulario = new BorradorDeFormulario({
		nombre: () => (esEdicion ? undefined : borrador),
		leer: () => ({
			nombre,
			piezas,
			minutos,
			preparacion,
			rinde,
			unidadDeRinde,
			soloDentro: soloDentro ? 'true' : '',
			dibujo
		}),
		escribir: (campos: CamposDeBorrador) => {
			nombre = campos.nombre ?? '';
			piezas = campos.piezas ?? '';
			minutos = campos.minutos ?? '';
			preparacion = campos.preparacion ?? '';
			rinde = campos.rinde ?? '';
			soloDentro = campos.soloDentro === 'true';
			unidadDeRinde = (campos.unidadDeRinde as UnidadDeRinde | undefined) ?? 'g';
			dibujo = (campos.dibujo as Dibujo | undefined) ?? '';
		}
	});

	// El arranque se toma una sola vez: despues el formulario es dueño de sus campos.
	$effect.pre(() => {
		if (arranqueAplicado) return;
		arranqueAplicado = true;
		if (inicial) {
			nombre = inicial.nombre;
			piezas = inicial.soloDentro ? '' : String(inicial.piezas);
			rinde = inicial.rinde ? String(inicial.rinde.cantidad) : '';
			soloDentro = Boolean(inicial.soloDentro);
			unidadDeRinde = inicial.rinde?.unidad ?? 'g';
			minutos = inicial.minutosDeTrabajo == null ? '' : String(inicial.minutosDeTrabajo);
			preparacion = inicial.preparacion ?? '';
			dibujo = inicial.dibujo ?? '';
		}
		borradorDeFormulario.iniciar();
	});

	function empezarDeCero() {
		errores = {};
		void borradorDeFormulario.empezarDeCero(() => referenciaNombre?.focus());
	}

	function validar(): Omit<DatosDeReceta, 'recargoPorciento'> | null {
		const nuevos: Record<string, string> = {};
		const cantidadPiezas = interpretarCantidad(piezas);
		const cantidadRinde = rinde.trim() ? interpretarCantidad(rinde) : null;
		const rindeNuevo =
			cantidadRinde !== null ? { cantidad: cantidadRinde, unidad: unidadDeRinde } : null;
		const minutosTrabajo = minutos.trim() ? interpretarEntero(minutos) : null;

		if (!nombre.trim()) nuevos.nombre = M.recetas.errorNombre;
		if (!aplicaSoloDentro) {
			if (cantidadPiezas === null) nuevos.piezas = M.recetas.errorPiezas;
			else if (!Number.isInteger(cantidadPiezas)) nuevos.piezas = M.recetas.errorPiezasEntero;
		}
		if (rinde.trim() && cantidadRinde === null) nuevos.rinde = M.comun.errorCantidadPositiva;
		else if (unidadDeRinde === 'u' && cantidadRinde !== null && !Number.isInteger(cantidadRinde))
			nuevos.rinde = M.recetasDentro.errorRindeEntero;
		else if (
			esEdicion &&
			usadaPor.length > 0 &&
			inicial?.rinde &&
			(rindeNuevo === null || familiaDe(inicial.rinde.unidad) !== familiaDe(unidadDeRinde))
		)
			nuevos.rinde = M.recetasDentro.errorCambiarRinde(usadaPor);
		if (minutos.trim() && minutosTrabajo === null) nuevos.minutos = M.recetas.errorMinutosDeTrabajo;
		errores = nuevos;

		if (Object.keys(nuevos).length > 0 || (!aplicaSoloDentro && cantidadPiezas === null))
			return null;
		return {
			nombre: nombre.trim(),
			piezas: aplicaSoloDentro ? 1 : cantidadPiezas!,
			...(aplicaSoloDentro ? { soloDentro: true } : {}),
			...(rindeNuevo ? { rinde: rindeNuevo } : {}),
			...(esEdicion && inicial?.rinde && rindeNuevo === null ? { rinde: null } : {}),
			...(minutosTrabajo !== null ? { minutosDeTrabajo: minutosTrabajo } : {}),
			preparacion,
			...(dibujo ? { dibujo } : {})
		};
	}

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const datos = validar();
		if (!datos) {
			alFallar?.();
			await tick();
			if (errores.nombre) referenciaNombre.focus();
			else if (errores.piezas) document.getElementById('piezas')?.focus();
			else if (errores.rinde) document.getElementById('rinde')?.focus();
			else document.getElementById('minutos-de-trabajo')?.focus();
			return;
		}

		if (await guardarConNombre(() => onGuardado(datos))) {
			errores.nombre = M.comun.errorNombreRepetido;
			alFallar?.();
			await tick();
			referenciaNombre?.focus();
			return;
		}
		if (!referenciaNombre?.isConnected) return;
		errores = {};
		if (esEdicion) return;
		nombre = '';
		piezas = '';
		rinde = '';
		soloDentro = false;
		unidadDeRinde = 'g';
		minutos = '';
		preparacion = '';
		dibujo = '';
		void borradorDeFormulario.alGuardar();
		await tick();
		referenciaNombre?.focus();
	}
</script>

<form
	novalidate
	onsubmit={guardar}
	aria-labelledby={mostrarTitulo ? (esEdicion ? 'edicion-de-receta' : 'alta-de-receta') : undefined}
	aria-label={mostrarTitulo ? undefined : titulo}
>
	{#if mostrarTitulo}
		<h2 id={esEdicion ? 'edicion-de-receta' : 'alta-de-receta'}>{titulo}</h2>
	{/if}
	{#if borradorDeFormulario.recuperado}
		<AvisoDeBorrador onEmpezarDeCero={empezarDeCero} />
	{/if}
	<div class="campos">
		<div class="campo">
			<label for="nombre" id="nombre-etiqueta" aria-hidden="true">{M.comun.etiquetaNombre}</label>
			<input
				bind:this={referenciaNombre}
				id="nombre"
				type="text"
				bind:value={nombre}
				aria-labelledby="nombre-etiqueta"
				aria-invalid={errores.nombre ? 'true' : undefined}
				aria-describedby={errores.nombre ? 'nombre-error' : undefined}
			/>
			{#if errores.nombre}<p id="nombre-error" class="error">{errores.nombre}</p>{/if}
		</div>

		{#if !aplicaSoloDentro}
			<CampoNumerico
				etiqueta={M.recetas.etiquetaPiezas}
				identificador="piezas"
				teclado="entero"
				bind:valor={piezas}
				mensajeError={errores.piezas ?? ''}
			/>
		{/if}
		<div class="fila-de-rinde">
			<CampoNumerico
				etiqueta={M.recetasDentro.etiquetaRinde}
				identificador="rinde"
				teclado="decimal"
				ayuda={M.recetasDentro.ayudaRinde}
				bind:valor={rinde}
				mensajeError={errores.rinde ?? ''}
			/>
			<div class="campo">
				<label for="unidad-de-rinde" id="unidad-de-rinde-etiqueta" aria-hidden="true"
					>{M.recetasDentro.etiquetaUnidadDeRinde}</label
				>
				<select
					id="unidad-de-rinde"
					bind:value={unidadDeRinde}
					aria-labelledby="unidad-de-rinde-etiqueta"
				>
					<option value="g">{M.recetas.unidades.g}</option>
					<option value="kg">{M.recetas.unidades.kg}</option>
					<option value="ml">{M.recetas.unidades.ml}</option>
					<option value="l">{M.recetas.unidades.l}</option>
					<option value="u">{M.recetas.unidades.u}</option>
				</select>
			</div>
		</div>
		{#if conRinde}
			<FilaInterruptor
				nombre={M.soloDentro.interruptor}
				activado={soloDentro}
				alCambiar={(valor) => (soloDentro = valor)}
			/>
		{/if}
		<CampoNumerico
			etiqueta={M.recetas.etiquetaMinutosDeTrabajo}
			identificador="minutos-de-trabajo"
			teclado="entero"
			bind:valor={minutos}
			mensajeError={errores.minutos ?? ''}
		/>
		<div class="campo">
			<label for="preparacion" id="preparacion-etiqueta" aria-hidden="true"
				>{M.recetas.etiquetaPreparacion}</label
			>
			<textarea
				id="preparacion"
				rows="6"
				bind:value={preparacion}
				aria-labelledby="preparacion-etiqueta"></textarea>
		</div>
		<div class="campo">
			<label for="dibujo" id="dibujo-etiqueta" aria-hidden="true">{M.dibujos.etiqueta}</label>
			<select id="dibujo" bind:value={dibujo} aria-labelledby="dibujo-etiqueta">
				<option value="">{M.dibujos.segunElNombre}</option>
				<option value="galleta">{M.dibujos.opciones.galleta}</option>
				<option value="pastel">{M.dibujos.opciones.pastel}</option>
				<option value="pan">{M.dibujos.opciones.pan}</option>
				<option value="chile">{M.dibujos.opciones.chile}</option>
				<option value="plato">{M.dibujos.opciones.plato}</option>
				<option value="sopa">{M.dibujos.opciones.sopa}</option>
				<option value="hamburguesa">{M.dibujos.opciones.hamburguesa}</option>
				<option value="pizza">{M.dibujos.opciones.pizza}</option>
				<option value="pescado">{M.dibujos.opciones.pescado}</option>
				<option value="camaron">{M.dibujos.opciones.camaron}</option>
				<option value="helado">{M.dibujos.opciones.helado}</option>
				<option value="bebida">{M.dibujos.opciones.bebida}</option>
				<option value="zanahoria">{M.dibujos.opciones.zanahoria}</option>
				<option value="queso">{M.dibujos.opciones.queso}</option>
				<option value="olla">{M.dibujos.opciones.olla}</option>
			</select>
		</div>
	</div>
	<button type="submit" class="boton-principal"
		>{#if esEdicion}{M.comun.botonGuardarCambios}{:else}<Mas tamano="1.25em" />{M.recetas
				.botonGuardar}{/if}</button
	>
</form>

<style>
	form,
	.campos {
		display: grid;
		gap: 1rem;
	}

	h2,
	p {
		margin: 0;
	}

	.campo {
		display: grid;
		gap: 0.35rem;
	}

	label {
		font-weight: 600;
	}

	.fila-de-rinde {
		display: grid;
		gap: 0.75rem;
	}

	@media (min-width: 520px) {
		.fila-de-rinde {
			grid-template-columns: 1fr 1fr;
		}
	}

	input,
	select,
	textarea {
		min-height: 44px;
		font: inherit;
	}

	input,
	select,
	textarea {
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		transition: border-color 150ms ease;
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}

	textarea {
		width: 100%;
		resize: vertical;
	}

	.error {
		color: var(--color-error);
	}
</style>
