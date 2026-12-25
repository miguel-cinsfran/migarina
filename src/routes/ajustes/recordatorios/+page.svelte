<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import SeleccionDeRecordatorios from '$lib/componentes/SeleccionDeRecordatorios.svelte';
	import { db, type Recordatorios } from '$lib/datos/db';
	import { guardarAjustes, obtenerAjustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { migaSeMuestra } from '$lib/miga/presencia';
	import { M } from '$lib/mensajes/ui';
	import { SONIDOS_DE_AVISO } from '$lib/recordatorios/canales';
	import {
		esNativo,
		pedirPermisoDeAvisos,
		probarAviso,
		sincronizarRecordatorios
	} from '$lib/recordatorios/recordatorios';
	import { sonido } from '$lib/sonido/sonido';

	const ajustesVivos = enVivo('ajustes', obtenerAjustes);
	let probando = $state(false);
	let colaDeGuardado = Promise.resolve();

	async function probar() {
		if (probando) return;
		probando = true;
		try {
			const resultado = await probarAviso();
			if (resultado === 'programado') avisar(M.recordatorios.pruebaProgramada);
			else if (resultado === 'sinPermiso') avisar(M.recordatorios.sinPermiso, 'error');
			else if (resultado === 'noDisponible') avisar(M.recordatorios.noDisponible);
			else {
				avisar(M.recordatorios.errorPrueba, 'error');
				sonido.reproducir('error');
			}
		} finally {
			probando = false;
		}
	}

	async function aplicar(cambio: Partial<Recordatorios>) {
		const ajustes = await obtenerAjustes();
		if (
			(cambio.entregas || cambio.cobros || cambio.respaldo) &&
			esNativo() &&
			!(await pedirPermisoDeAvisos())
		) {
			avisar(M.recordatorios.sinPermiso, 'error');
			return;
		}
		await guardarAjustes(db, {
			recordatorios: { ...ajustes.recordatorios, ...cambio }
		});
		await sincronizarRecordatorios();
		const maullido =
			cambio.sonido !== undefined && cambio.sonido !== 'telefono' && migaSeMuestra()
				? SONIDOS_DE_AVISO[cambio.sonido].muestra
				: undefined;
		if (maullido) sonido.escuchar(maullido);
		else {
			if (!esNativo()) avisar(M.recordatorios.noDisponible);
			else if (!('entregas' in cambio || 'cobros' in cambio || 'respaldo' in cambio))
				avisar(M.ajustes.cambiosGuardados);
			sonido.reproducir('ajuste');
		}
	}

	function guardar(cambio: Partial<Recordatorios>): Promise<void> {
		colaDeGuardado = colaDeGuardado
			.then(() => aplicar(cambio))
			.catch(() => {
				avisar(M.recordatorios.errorGuardar, 'error');
				sonido.reproducir('error');
			});
		return colaDeGuardado;
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.recordatorios.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.recordatorios.titulo}</h1>
	<p>{M.recordatorios.descripcion}</p>
	{#if !esNativo()}
		<p>{M.recordatorios.noDisponible}</p>
	{/if}
	{#if ajustesVivos.valor}
		<SeleccionDeRecordatorios
			recordatorios={ajustesVivos.valor.recordatorios}
			onCambiar={guardar}
		/>
		<button type="button" class="boton-secundario" onclick={probar}
			>{M.recordatorios.botonProbar}</button
		>
	{:else}
		<p>{M.ajustes.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
