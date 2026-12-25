<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { actualizaciones } from '$lib/actualizacion/actualizaciones.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FilaInterruptor from '$lib/componentes/FilaInterruptor.svelte';
	import GrupoDeOpciones from '$lib/componentes/GrupoDeOpciones.svelte';
	import PermisoDeInstalar from '$lib/componentes/PermisoDeInstalar.svelte';
	import VersionNueva from '$lib/componentes/VersionNueva.svelte';
	import { fechaLarga } from '$lib/interfaz/fechas';
	import { M } from '$lib/mensajes/ui';
	import { AJUSTES } from '$lib/preferencias/ajustes';
	import { esNativo, pedirPermisoDeAvisos } from '$lib/recordatorios/recordatorios';
	import { sonido } from '$lib/sonido/sonido';
	import { VERSION } from '$lib/version';

	type Modo = ReturnType<typeof AJUSTES.actualizaciones.modo.leer>;
	const ETIQUETAS: Record<Modo, string> = {
		avisar: M.actualizaciones.modo.avisarEtiqueta,
		instalar: M.actualizaciones.modo.instalarEtiqueta,
		nunca: M.actualizaciones.modo.nuncaEtiqueta
	};
	const OPCIONES = [
		{
			valor: 'avisar',
			etiqueta: M.actualizaciones.modo.avisarEtiqueta,
			descripcion: M.actualizaciones.modo.avisarDescripcion
		},
		{
			valor: 'instalar',
			etiqueta: M.actualizaciones.modo.instalarEtiqueta,
			descripcion: M.actualizaciones.modo.instalarDescripcion
		},
		{
			valor: 'nunca',
			etiqueta: M.actualizaciones.modo.nuncaEtiqueta,
			descripcion: M.actualizaciones.modo.nuncaDescripcion
		}
	];

	let modo = $state<string>('avisar');
	let soloWifi = $state(true);
	let buscando = $state(false);
	let estadoLeido = $state(false);
	let permisoEnVersion = $state(false);
	let tituloPermiso: HTMLHeadingElement | undefined = $state();

	$effect(() => {
		if (actualizaciones.nueva === null) permisoEnVersion = false;
	});

	onMount(() => {
		modo = AJUSTES.actualizaciones.modo.leer();
		soloWifi = AJUSTES.actualizaciones.soloWifi.leer();
		void (async () => {
			await actualizaciones.refrescar();
			estadoLeido = true;
		})();
	});

	async function buscar() {
		if (buscando) return;
		buscando = true;
		try {
			avisar(M.actualizaciones.buscando);
			const resultado = await actualizaciones.buscar();
			if (resultado === 'nueva') {
				await tick();
				document.querySelector<HTMLElement>('h2[tabindex="-1"]')?.focus();
			} else if (resultado === 'alDia') {
				avisar(M.actualizaciones.alDia);
			} else {
				avisar(M.actualizaciones.fallos.busqueda, 'error');
				sonido.reproducir('error');
			}
		} finally {
			buscando = false;
		}
	}

	async function elegirModo(valor: string) {
		const elegido = valor as Modo;
		const sinPermiso = elegido === 'avisar' && !(await pedirPermisoDeAvisos());
		AJUSTES.actualizaciones.modo.guardar(elegido);
		modo = elegido;
		sonido.reproducir('ajuste');
		if (sinPermiso) {
			avisar(M.recordatorios.sinPermiso, 'error');
			return;
		}
		avisar(M.actualizaciones.modoElegido(ETIQUETAS[elegido]));
		if (elegido === 'instalar') void actualizaciones.alMostrarse();
	}

	function elegirSoloWifi(valor: boolean) {
		AJUSTES.actualizaciones.soloWifi.guardar(valor);
		soloWifi = valor;
		sonido.reproducir('ajuste');
	}

	async function abrirPermiso() {
		await actualizaciones.pedirPermiso();
		await actualizaciones.refrescar();
		if (actualizaciones.puedeInstalar) {
			await tick();
			document.getElementById(`actualizaciones-modo-${modo}`)?.focus();
		} else {
			await tick();
			tituloPermiso?.focus();
		}
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.actualizaciones.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.actualizaciones.titulo}</h1>
	<p>{M.actualizaciones.instalada(VERSION)}</p>
	{#if esNativo()}
		{#if actualizaciones.ultimaBusqueda !== null}
			<p>{M.actualizaciones.ultimaBusqueda(fechaLarga(actualizaciones.ultimaBusqueda))}</p>
		{/if}
		{#if actualizaciones.nueva}
			<VersionNueva
				motor={actualizaciones}
				alCambiarPermiso={(visible) => (permisoEnVersion = visible)}
			/>
		{/if}
		{#if actualizaciones.fase !== 'descargando' && actualizaciones.fase !== 'instalando'}
			<button
				type="button"
				class={actualizaciones.nueva ? 'boton-secundario' : 'boton-principal'}
				onclick={buscar}>{M.actualizaciones.botonBuscar}</button
			>
		{/if}
		<GrupoDeOpciones
			leyenda={M.actualizaciones.modo.leyenda}
			nombre="actualizaciones-modo"
			opciones={OPCIONES}
			bind:valor={modo}
			alCambiar={elegirModo}
		/>
		{#if modo === 'instalar'}
			<FilaInterruptor
				nombre={M.actualizaciones.soloWifi}
				activado={soloWifi}
				alCambiar={elegirSoloWifi}
			/>
		{/if}
		{#if modo === 'instalar' && estadoLeido && !actualizaciones.puedeInstalar && !permisoEnVersion}
			<PermisoDeInstalar alAbrir={abrirPermiso} bind:titulo={tituloPermiso} />
		{/if}
	{:else}
		<p>{M.actualizaciones.noDisponible}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
