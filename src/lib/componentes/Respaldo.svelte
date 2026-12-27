<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { Capacitor } from '@capacitor/core';
	import { Filesystem } from '@capacitor/filesystem';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { anunciarPolite } from '$lib/a11y/live-region';
	import { intentarCopiaAutomatica, leerUltimaCopia } from '$lib/datos/copia-automatica';
	import {
		armarExportacion,
		aplicarImportacion,
		guardarArchivo,
		guardarCopiaPrevia,
		leerArchivo,
		nombreDeArchivo
	} from '$lib/datos/respaldo';
	import type { Exportacion } from '$lib/datos/esquema';
	import { db } from '$lib/datos/db';
	import { fechaLarga } from '$lib/interfaz/fechas';
	import { AJUSTES } from '$lib/preferencias/ajustes';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';
	import FilaInterruptor from './FilaInterruptor.svelte';

	const esNativo = Capacitor.isNativePlatform();
	let procesando = $state(false);
	let entradaArchivo = $state<HTMLInputElement | null>(null);
	let archivoParaImportar = $state<Exportacion | null>(null);
	let contenidoArchivo = $state<string | null>(null);
	let sinCopia = $state(false);
	let androidViejo = $state(false);
	let automatica = $state(AJUSTES.respaldo.automatica.leer());
	let ultima = $state<number | null>(leerUltimaCopia());

	let { mostrarTitulo = true }: { mostrarTitulo?: boolean } = $props();

	onMount(() => {
		automatica = AJUSTES.respaldo.automatica.leer();
		ultima = leerUltimaCopia();
		if (!esNativo) return;
		// Desde Android 11 responde siempre que sí, sin preguntar nada.
		Filesystem.checkPermissions().then(
			(permiso) => (androidViejo = permiso.publicStorage !== 'granted'),
			() => undefined
		);
	});

	async function cambiarAutomatica(valor: boolean) {
		automatica = valor;
		AJUSTES.respaldo.automatica.guardar(valor);
		if (!valor) return;
		await intentarCopiaAutomatica(db);
		ultima = leerUltimaCopia();
	}

	async function exportar() {
		procesando = true;
		try {
			const nombre = nombreDeArchivo(Date.now());
			const destino = await guardarArchivo(await armarExportacion(db), nombre);
			avisar(
				destino === 'documentos'
					? M.respaldo.respaldoEnDocumentos(nombre)
					: M.respaldo.respaldoGuardado(nombre)
			);
			sonido.reproducir('respaldo');
		} catch {
			avisar(M.respaldo.errorGuardar, 'error');
			sonido.reproducir('error');
		} finally {
			procesando = false;
		}
	}

	async function elegirArchivo(evento: Event) {
		sinCopia = false;
		archivoParaImportar = null;
		contenidoArchivo = null;
		const archivo = (evento.currentTarget as HTMLInputElement).files?.[0] ?? null;
		if (!archivo) return;
		let resultado: ReturnType<typeof leerArchivo>;
		try {
			resultado = leerArchivo(await archivo.text());
		} catch {
			resultado = { motivo: 'formato' };
		}
		if ('motivo' in resultado) {
			avisar(
				resultado.motivo === 'version' ? M.respaldo.errorVersion : M.respaldo.errorFormato,
				'error'
			);
			sonido.reproducir('error');
			if (entradaArchivo) entradaArchivo.value = '';
			return;
		}
		archivoParaImportar = resultado.archivo;
		contenidoArchivo = M.respaldo.contenido(
			fechaLarga(resultado.archivo.fechaExportacion),
			resultado.archivo.pedidos.length,
			resultado.archivo.recetas.length,
			resultado.archivo.ingredientes.length,
			resultado.archivo.mercancias.length
		);
		anunciarPolite(contenidoArchivo);
	}

	async function cancelarImportacion() {
		// Se descarta el archivo elegido y se vuelve al campo, sin tocar nada guardado.
		sinCopia = false;
		archivoParaImportar = null;
		contenidoArchivo = null;
		if (entradaArchivo) entradaArchivo.value = '';
		sonido.reproducir('cancelar');
		await tick();
		entradaArchivo?.focus();
	}

	async function importar() {
		if (!archivoParaImportar) {
			avisar(M.respaldo.errorElegir, 'error');
			sonido.reproducir('error');
			return;
		}
		procesando = true;
		try {
			let nombreCopia: string | null = null;
			if (!sinCopia) {
				try {
					nombreCopia = await guardarCopiaPrevia(db);
				} catch {
					sinCopia = true;
					avisar(M.respaldo.errorCopiaPrevia, 'error');
					sonido.reproducir('error');
					return;
				}
			}
			await aplicarImportacion(db, archivoParaImportar);
			const [ingredientes, recetas] = await Promise.all([
				db.ingredientes.count(),
				db.recetas.count()
			]);
			avisar(
				nombreCopia
					? M.respaldo.importadoConCopia(ingredientes, recetas, nombreCopia)
					: M.respaldo.respaldoImportado(ingredientes, recetas)
			);
			sinCopia = false;
			archivoParaImportar = null;
			contenidoArchivo = null;
			if (entradaArchivo) entradaArchivo.value = '';
			sonido.reproducir('respaldo');
		} catch {
			avisar(M.respaldo.errorImportar, 'error');
			sonido.reproducir('error');
		} finally {
			procesando = false;
		}
	}
</script>

<section
	aria-labelledby={mostrarTitulo ? 'titulo-respaldo' : undefined}
	aria-label={mostrarTitulo ? undefined : M.respaldo.titulo}
>
	{#if mostrarTitulo}
		<h2 id="titulo-respaldo">{M.respaldo.titulo}</h2>
	{/if}
	<p>{M.respaldo.descripcion}</p>
	<button type="button" class="boton-secundario" onclick={exportar} aria-busy={procesando}
		>{M.respaldo.botonExportar}</button
	>
	{#if androidViejo}
		<p class="aviso">{M.respaldo.androidViejo}</p>
	{:else if esNativo}
		<div class="bloque">
			<FilaInterruptor
				nombre={M.respaldo.automatica}
				detalle={M.respaldo.automaticaDetalle}
				activado={automatica}
				alCambiar={cambiarAutomatica}
			/>
		</div>
		{#if ultima !== null}
			<p>{M.respaldo.ultimaAutomatica(fechaLarga(ultima))}</p>
		{:else if automatica}
			<p>{M.respaldo.sinAutomatica}</p>
		{/if}
	{/if}
	<div class="importar">
		<label for="archivo-respaldo" id="archivo-respaldo-etiqueta" aria-hidden="true"
			>{M.respaldo.etiquetaArchivo}</label
		>
		<input
			bind:this={entradaArchivo}
			id="archivo-respaldo"
			type="file"
			accept="application/json,application/octet-stream,.json"
			onchange={elegirArchivo}
			aria-labelledby="archivo-respaldo-etiqueta"
		/>
		{#if contenidoArchivo && archivoParaImportar}
			<p>{contenidoArchivo}</p>
			<p class="aviso">{M.respaldo.avisoReemplazo}</p>
			<div class="fila-de-botones">
				<button type="button" class="boton-secundario" onclick={cancelarImportacion}
					>{M.comun.botonCancelar}</button
				>
				<button type="button" class="boton-principal" onclick={importar} aria-busy={procesando}
					>{M.respaldo.botonReemplazar}</button
				>
			</div>
		{/if}
	</div>
</section>

<style>
	/* minmax(0, 1fr): sin esto, el selector de archivo impone su ancho
	   propio a la columna y la sección se sale de la pantalla. */
	section,
	.importar {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	h2,
	p {
		margin: 0;
	}

	label {
		font-weight: 600;
	}

	input {
		min-height: 44px;
		max-width: 100%;
		border: 0;
		background: none;
		padding: 0;
		font: inherit;
	}

	input::file-selector-button {
		min-height: 44px;
		padding: 0.6rem 1rem;
		margin-inline-end: 0.75rem;
		border: 2px solid var(--color-accent);
		border-radius: var(--radio-control);
		background: var(--color-surface);
		color: var(--color-accent);
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}

	.aviso {
		color: var(--color-aviso);
		font-weight: 600;
	}
</style>
