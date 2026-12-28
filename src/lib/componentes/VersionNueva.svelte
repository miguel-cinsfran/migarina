<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { actualizaciones, type Fallo } from '$lib/actualizacion/actualizaciones.svelte';
	import PermisoDeInstalar from './PermisoDeInstalar.svelte';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import { tick, untrack } from 'svelte';

	type Motor = typeof actualizaciones;
	let {
		motor = actualizaciones,
		alCambiarPermiso
	}: { motor?: Motor; alCambiarPermiso?: (visible: boolean) => void } = $props();

	let faltaPermiso = $state(false);
	let esperandoPermiso = false;
	let esperandoConfirmacion = false;
	let ultimoFallo: Fallo = untrack(() => motor.fallo);
	let faseVista = untrack(() => motor.fase);
	let botonPrincipal: HTMLButtonElement | undefined = $state();
	let botonCancelar: HTMLButtonElement | undefined = $state();
	let tituloPermiso: HTMLHeadingElement | undefined = $state();

	$effect(() => {
		alCambiarPermiso?.(faltaPermiso);
	});

	function anunciarFallo(fallo: Exclude<Fallo, null>) {
		if (fallo === ultimoFallo) return;
		ultimoFallo = fallo;
		if (fallo === 'cancelada') avisar(M.actualizaciones.fallos.cancelada);
		else {
			avisar(M.actualizaciones.fallos[fallo], 'error');
			sonido.reproducir('error');
		}
	}

	$effect(() => {
		const fase = motor.fase;
		const fallo = motor.fallo;
		const anterior = faseVista;
		if (fase !== faseVista) {
			faseVista = fase;
			if (fase === 'descargando') void tick().then(() => botonCancelar?.focus());
			else if (fase === 'quieta' && (anterior === 'descargando' || anterior === 'instalando'))
				void tick().then(() => botonPrincipal?.focus());
		}
		if (
			fallo !== null &&
			fallo !== ultimoFallo &&
			(esperandoConfirmacion ||
				fase === 'descargando' ||
				fase === 'instalando' ||
				(fase === 'quieta' && (anterior === 'descargando' || anterior === 'instalando')))
		) {
			anunciarFallo(fallo);
			if (esperandoConfirmacion) {
				esperandoConfirmacion = false;
				void tick().then(() => botonPrincipal?.focus());
			}
		}
	});

	$effect(() => {
		if (faltaPermiso && esperandoPermiso && motor.puedeInstalar) {
			faltaPermiso = false;
			esperandoPermiso = false;
			void instalar();
		}
	});

	async function instalar() {
		ultimoFallo = null;
		esperandoConfirmacion = false;
		const resultado = await motor.instalar();
		if (resultado === 'entregada') {
			esperandoConfirmacion = true;
			if (motor.fallo !== null && motor.fase === 'quieta') {
				anunciarFallo(motor.fallo);
				esperandoConfirmacion = false;
				await tick();
				botonPrincipal?.focus();
			} else if (motor.fase === 'instalando') avisar(M.actualizaciones.instalando);
			return;
		}
		if (resultado === 'sinPermiso') {
			esperandoPermiso = true;
			faltaPermiso = true;
			await tick();
			tituloPermiso?.focus();
			return;
		}
		const fallo = motor.fallo ?? 'instalacion';
		anunciarFallo(fallo);
		await tick();
		botonPrincipal?.focus();
	}

	async function accionPrincipal() {
		ultimoFallo = null;
		esperandoConfirmacion = false;
		if (motor.lista) {
			await instalar();
			return;
		}
		avisar(M.actualizaciones.descargando);
		const descarga = motor.descargar();
		await tick();
		botonCancelar?.focus();
		const bajo = await descarga;
		if (!bajo) {
			const fallo = motor.fallo;
			if (fallo) anunciarFallo(fallo);
			await tick();
			botonPrincipal?.focus();
			return;
		}
		await instalar();
	}

	async function cancelar() {
		ultimoFallo = null;
		await motor.cancelar();
		await tick();
		botonPrincipal?.focus();
	}

	async function abrirPermiso() {
		await motor.pedirPermiso();
		if (!motor.puedeInstalar) {
			await tick();
			tituloPermiso?.focus();
		}
	}
</script>

{#if motor.nueva}
	<section aria-labelledby="version-nueva-titulo">
		<h2 id="version-nueva-titulo" tabindex="-1">
			{M.actualizaciones.disponible(motor.nueva.version)}
		</h2>
		{#if motor.nueva.novedades.length > 0}
			<ul>
				{#each motor.nueva.novedades as novedad, indice (indice)}
					<li>{novedad}</li>
				{/each}
			</ul>
		{/if}
		{#if motor.lista}
			<p>{M.actualizaciones.lista}</p>
		{:else}
			<p>{M.actualizaciones.tamano((motor.nueva.tamano / 1000000).toFixed(1))}</p>
		{/if}
		<p>{M.actualizaciones.seCierra}</p>
		{#if motor.fase === 'descargando'}
			<progress max="100" value={motor.porcentaje} aria-label={M.actualizaciones.progreso}
			></progress>
			<button type="button" class="boton-secundario" bind:this={botonCancelar} onclick={cancelar}
				>{M.actualizaciones.botonCancelar}</button
			>
		{:else if motor.fase === 'instalando'}
			<p>{M.actualizaciones.instalando}</p>
		{:else}
			<button
				type="button"
				class="boton-principal"
				bind:this={botonPrincipal}
				onclick={accionPrincipal}
			>
				{motor.lista ? M.actualizaciones.botonInstalar : M.actualizaciones.botonDescargar}
			</button>
		{/if}
		{#if faltaPermiso}
			<PermisoDeInstalar alAbrir={abrirPermiso} bind:titulo={tituloPermiso} />
		{/if}
	</section>
{/if}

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

	ul {
		display: grid;
		gap: 0.5rem;
		padding: 0;
	}

	li {
		position: relative;
		padding-left: 1.25rem;
	}

	/* Dibujado y no escrito: el lector leería la viñeta en cada renglón. */
	li::before {
		position: absolute;
		top: 0.55em;
		left: 0.25rem;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: var(--color-accion);
		content: '';
	}

	progress {
		display: block;
		width: 100%;
		height: 0.75rem;
		appearance: none;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-alt);
		color: var(--color-accion);
	}

	progress::-webkit-progress-bar {
		border-radius: var(--radio-control);
		background: var(--color-surface-alt);
	}

	progress::-webkit-progress-value {
		border-radius: var(--radio-control);
		background: var(--color-accion);
	}

	progress::-moz-progress-bar {
		border-radius: var(--radio-control);
		background: var(--color-accion);
	}
</style>
