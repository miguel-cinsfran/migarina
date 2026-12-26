<script lang="ts">
	import { onMount } from 'svelte';
	import { actualizaciones } from '$lib/actualizacion/actualizaciones.svelte';
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import MigaDeSeccion from '$lib/componentes/MigaDeSeccion.svelte';
	import Altavoz from '$lib/componentes/iconos/Altavoz.svelte';
	import ArenaDeReloj from '$lib/componentes/iconos/ArenaDeReloj.svelte';
	import Balanza from '$lib/componentes/iconos/Balanza.svelte';
	import Campana from '$lib/componentes/iconos/Campana.svelte';
	import Descargar from '$lib/componentes/iconos/Descargar.svelte';
	import Disquete from '$lib/componentes/iconos/Disquete.svelte';
	import Gato from '$lib/componentes/iconos/Gato.svelte';
	import Informacion from '$lib/componentes/iconos/Informacion.svelte';
	import Monedas from '$lib/componentes/iconos/Monedas.svelte';
	import Musica from '$lib/componentes/iconos/Musica.svelte';
	import Paleta from '$lib/componentes/iconos/Paleta.svelte';
	import Tienda from '$lib/componentes/iconos/Tienda.svelte';
	import { obtenerAjustes } from '$lib/datos/consultas';
	import type { Ajustes as AjustesDeBase } from '$lib/datos/db';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { costoDeHoraCc } from '$lib/dominio/costos';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import { MEDIDAS_DE_FABRICA } from '$lib/dominio/medidas';
	import { nombreDeMoneda } from '$lib/dominio/monedas';
	import type { Moneda } from '$lib/dominio/tipos';
	import { leerAspecto, type PreferenciaAspecto } from '$lib/aspecto/aspecto';
	import { etiquetaDeAspecto } from '$lib/interfaz/etiquetas';
	import { M } from '$lib/mensajes/ui';
	import { migaSeMuestra } from '$lib/miga/presencia';
	import { AJUSTES } from '$lib/preferencias/ajustes';
	import { VERSION } from '$lib/version';

	const ajustesVivos = enVivo('ajustes', obtenerAjustes);
	function valorTrabajo(trabajo: AjustesDeBase['trabajo'], moneda: Moneda): string {
		if (!trabajo) return M.ajustes.sinTrabajo;
		const hora = costoDeHoraCc(trabajo);
		return hora === null
			? M.ajustes.sinTrabajo
			: M.ajustes.valorTrabajo(formatear(aCentavos(hora), moneda));
	}
	type Modo = ReturnType<typeof AJUSTES.actualizaciones.modo.leer>;
	const ETIQUETAS_DE_MODO: Record<Modo, string> = {
		avisar: M.actualizaciones.modo.avisarEtiqueta,
		instalar: M.actualizaciones.modo.instalarEtiqueta,
		nunca: M.actualizaciones.modo.nuncaEtiqueta
	};

	let aspecto = $state<PreferenciaAspecto>('sistema');
	let muestraMiga = $state(migaSeMuestra());
	let sonidosMiga = $state(AJUSTES.miga.sonidos.leer());
	let movimientoMiga = $state(AJUSTES.miga.movimiento.leer());
	let musicaActivada = $state(AJUSTES.musica.activada.leer());
	let musicaVolumen = $state(AJUSTES.musica.volumen.leer());
	let modoActualizaciones = $state<Modo>('avisar');

	onMount(() => {
		aspecto = leerAspecto();
		muestraMiga = migaSeMuestra();
		sonidosMiga = AJUSTES.miga.sonidos.leer();
		movimientoMiga = AJUSTES.miga.movimiento.leer();
		musicaActivada = AJUSTES.musica.activada.leer();
		musicaVolumen = AJUSTES.musica.volumen.leer();
		modoActualizaciones = AJUSTES.actualizaciones.modo.leer();
	});
</script>

<svelte:head><title>{M.comun.tituloDe(M.barra.nombres.ajustes)}</title></svelte:head>

<div class="pantalla">
	<h1 tabindex="-1">{M.barra.nombres.ajustes}</h1>
	<MigaDeSeccion seccion="ajustes" />
	{#if ajustesVivos.valor}
		<section aria-labelledby="grupo-precios">
			<h2 id="grupo-precios">{M.ajustes.grupoPrecios}</h2>
			<ul class="bloque">
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.negocioTitulo}
						valor={ajustesVivos.valor.negocio?.nombre || M.ajustes.sinNegocio}
						icono={Tienda}
						destino="/ajustes/negocio"
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.preciosTitulo}
						valor={M.ajustes.valorPrecios(
							nombreDeMoneda(ajustesVivos.valor.moneda.codigo),
							ajustesVivos.valor.recargoPorciento
						)}
						icono={Monedas}
						destino="/ajustes/precios"
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.medidas.titulo}
						valor={M.medidas.valorUso(ajustesVivos.valor.medidas?.uso ?? MEDIDAS_DE_FABRICA.uso)}
						icono={Balanza}
						destino="/ajustes/medidas"
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.trabajoTitulo}
						valor={valorTrabajo(ajustesVivos.valor.trabajo, ajustesVivos.valor.moneda)}
						icono={ArenaDeReloj}
						destino="/ajustes/trabajo"
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.recordatoriosTitulo}
						valor={M.ajustes.valorRecordatorios(
							ajustesVivos.valor.recordatorios.entregas,
							ajustesVivos.valor.recordatorios.cobros,
							ajustesVivos.valor.recordatorios.respaldo
						)}
						icono={Campana}
						destino="/ajustes/recordatorios"
					/>
				</li>
			</ul>
		</section>
		<section aria-labelledby="grupo-aspecto">
			<h2 id="grupo-aspecto">{M.ajustes.grupoAspecto}</h2>
			<ul class="bloque">
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.aspecto.titulo}
						valor={etiquetaDeAspecto(aspecto)}
						icono={Paleta}
						destino="/ajustes/aspecto"
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.sonidosTitulo}
						valor={M.ajustes.valorSonidos(ajustesVivos.valor.sonidos)}
						icono={Altavoz}
						destino="/ajustes/sonidos"
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.musica.titulo}
						valor={M.ajustes.musica.valor(musicaActivada, Math.round(musicaVolumen * 100))}
						icono={Musica}
						destino="/ajustes/musica"
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.miga.titulo}
						valor={muestraMiga
							? M.ajustes.miga.valor(sonidosMiga, movimientoMiga)
							: M.ajustes.miga.noSeMuestra}
						icono={Gato}
						destino="/ajustes/miga"
					/>
				</li>
			</ul>
		</section>
		<section aria-labelledby="grupo-datos">
			<h2 id="grupo-datos">{M.ajustes.grupoDatos}</h2>
			<ul class="bloque">
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.respaldoTitulo}
						icono={Disquete}
						destino="/ajustes/respaldo"
					/>
				</li>
			</ul>
		</section>
		<section aria-labelledby="grupo-informacion">
			<h2 id="grupo-informacion">{M.ajustes.grupoInformacion}</h2>
			<ul class="bloque">
				<li>
					<FilaDeAjuste
						titulo={M.actualizaciones.titulo}
						valor={actualizaciones.nueva
							? M.actualizaciones.disponible(actualizaciones.nueva.version)
							: ETIQUETAS_DE_MODO[modoActualizaciones]}
						icono={Descargar}
						destino="/ajustes/actualizaciones"
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.ajustes.acerca.titulo}
						valor={M.ajustes.acerca.version(VERSION)}
						icono={Informacion}
						destino="/ajustes/acerca"
					/>
				</li>
			</ul>
		</section>
	{:else}
		<p>{M.ajustes.cargando}</p>
	{/if}
</div>

<style>
	h1,
	h2,
	p,
	ul {
		margin: 0;
	}

	section {
		display: grid;
		gap: 0.75rem;
	}

	li {
		min-width: 0;
	}
</style>
