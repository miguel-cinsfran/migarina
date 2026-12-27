<script lang="ts">
	import '../app.css';
	import favicon from '$lib/assets/favicon.svg';
	import AvisoVisible from '$lib/componentes/AvisoVisible.svelte';
	import BarraDePestanas from '$lib/componentes/BarraDePestanas.svelte';
	import BordeDeMantel from '$lib/componentes/BordeDeMantel.svelte';
	import FestejoDeMiga from '$lib/componentes/FestejoDeMiga.svelte';
	import { afterNavigate, goto, onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Capacitor } from '@capacitor/core';
	import { obtenerVolver } from '$lib/navegacion/atras-pantalla';
	import {
		decidirAccionAtras,
		esRutaDePestana,
		PLAZO_DOBLE_ATRAS_MS
	} from '$lib/navegacion/atras-telefono';
	import { enfocarEncabezado, enfocarLlegada, prepararLlegada } from '$lib/a11y/foco';
	import { anunciarPolite } from '$lib/a11y/live-region';
	import RouteAnnouncer from '$lib/a11y/RouteAnnouncer.svelte';
	import { onMount, tick } from 'svelte';
	import { sonido } from '$lib/sonido/sonido';
	import { musica } from '$lib/sonido/musica';
	import { aplicarPreferenciaAspecto, iniciarEscuchaSistema } from '$lib/aspecto/aspecto';
	import {
		aplicarMovimiento,
		hayMovimiento,
		iniciarEscuchaMovimiento
	} from '$lib/aspecto/movimiento';
	import { registrarPaso } from '$lib/navegacion/recorrido';
	import { consumirMarcaVolver, decidirTransicion } from '$lib/navegacion/transicion';
	import { esRaiz, remontarAlCambiarDia, seccionDeRuta } from '$lib/navegacion/secciones';
	import { obtenerAjustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { M } from '$lib/mensajes/ui';
	import { vigilarActualizaciones } from '$lib/actualizacion/vigilar';
	import { temporizador } from '$lib/cocina/temporizador.svelte';
	import { escucharToquesDeAvisos, vigilarRecordatorios } from '$lib/recordatorios/recordatorios';
	import { vigilarCopias } from '$lib/datos/copia-automatica';
	import { iniciarToques } from '$lib/interfaz/toque';

	let { children } = $props();
	let avisoAtras = $state('');
	let remontaje = $state(0);
	const ajustes = enVivo('ajustes', obtenerAjustes);

	function diaDeHoy(): string {
		const hoy = new Date();
		return `${hoy.getFullYear()}-${hoy.getMonth()}-${hoy.getDate()}`;
	}
	let diaLocal = $state(diaDeHoy());

	$effect(() => {
		if (ajustes.valor) sonido.habilitar(ajustes.valor.sonidos);
	});

	// La WebView no desplaza sola cuando el lector mueve el foco.
	const traerAlaVista = (e: FocusEvent) =>
		(e.target as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest' });

	const nombreDeSeccion = (ruta: string) => M.barra.nombres[seccionDeRuta(ruta)];

	afterNavigate(() => {
		diaLocal = diaDeHoy();
		enfocarLlegada();
	});

	onNavigate((navegacion) => {
		const desde = navegacion.from?.url.pathname ?? null;
		const hasta = navegacion.to?.url.pathname ?? null;
		const esVolver = consumirMarcaVolver() || navegacion.type === 'popstate';
		if (desde !== null && hasta !== null) {
			registrarPaso(desde, hasta, esVolver, document.querySelector('h1')?.textContent ?? '');
		}
		prepararLlegada(esVolver ? desde : null);
		const sentido = decidirTransicion(desde, hasta, navegacion.type, esVolver);
		if (sentido === 'ninguna' || !document.startViewTransition || !hayMovimiento()) return;
		document.documentElement.dataset.sentidoTransicion = sentido;
		return new Promise<void>((resolver) => {
			const transicion = document.startViewTransition(async () => {
				resolver();
				await navegacion.complete.catch(() => undefined);
			});
			// Con otra navegación encima, el navegador saltea esta animación y rechaza.
			transicion.ready.catch(() => undefined);
		});
	});

	onMount(() => {
		const dejarToques = iniciarToques(document.documentElement);
		document.addEventListener('focusin', traerAlaVista);
		aplicarPreferenciaAspecto();
		const dejarDeEscuchar = iniciarEscuchaSistema();
		aplicarMovimiento();
		const dejarMovimiento = iniciarEscuchaMovimiento();
		const dejarDeVigilar = vigilarRecordatorios();
		const dejarDeVigilarCopias = vigilarCopias();
		const dejarDeVigilarActualizaciones = vigilarActualizaciones(
			() => esRutaDePestana(page.url.pathname) && temporizador.estado !== 'corriendo'
		);
		const dejarDeEscucharAvisos = escucharToquesDeAvisos((destino) => {
			void goto(resolve(destino as '/')).catch(() => undefined);
		});
		sonido.despertar();
		if (document.visibilityState === 'visible') musica.abrir();
		const alCambiarMusica = () => {
			if (document.visibilityState === 'hidden') musica.pausar();
			else if (document.visibilityState === 'visible') musica.volver();
		};
		document.addEventListener('visibilitychange', alCambiarMusica);

		// Android deja la aplicación viva de un día para otro: las listas y la
		// ficha de pedidos muestran textos relativos a hoy y mañana.
		const alHacerseVisible = async () => {
			if (document.visibilityState !== 'visible') return;
			const hoy = diaDeHoy();
			if (hoy === diaLocal || !remontarAlCambiarDia(page.url.pathname)) return;
			diaLocal = hoy;
			remontaje += 1;
			await tick();
			enfocarEncabezado();
		};
		document.addEventListener('visibilitychange', alHacerseVisible);

		// Solo en el teléfono el botón atrás hace lo mismo que el Volver
		// visible: en la web el navegador ya se encarga.
		let quitarAtras: (() => void) | undefined;
		if (Capacitor.isNativePlatform()) {
			let vivo = true;
			let armado = false;
			let temporizador: ReturnType<typeof setTimeout> | undefined;
			void (async () => {
				const { App } = await import('@capacitor/app');
				if (!vivo) return;
				const suscripcion = await App.addListener('backButton', ({ canGoBack }) => {
					const evento = new CustomEvent('volveratras', { cancelable: true });
					window.dispatchEvent(evento);
					if (evento.defaultPrevented) return;
					const ruta = page.url.pathname;
					const accion = decidirAccionAtras(
						esRutaDePestana(ruta),
						ruta === '/',
						armado,
						obtenerVolver() !== null
					);
					if (accion.tipo === 'volver-pantalla') obtenerVolver()?.();
					else if (accion.tipo === 'ir-a-inicio') void goto(resolve('/')).catch(() => undefined);
					else if (accion.tipo === 'armar-doble-atras') {
						armado = true;
						avisoAtras = M.comun.avisoDobleAtras;
						anunciarPolite(M.comun.avisoDobleAtras);
						if (temporizador !== undefined) clearTimeout(temporizador);
						temporizador = setTimeout(() => {
							armado = false;
							avisoAtras = '';
						}, PLAZO_DOBLE_ATRAS_MS);
					} else if (accion.tipo === 'minimizar') void App.minimizeApp().catch(() => undefined);
					else if (canGoBack) window.history.back();
					else void App.minimizeApp().catch(() => undefined);
				});
				quitarAtras = () => {
					vivo = false;
					if (temporizador !== undefined) clearTimeout(temporizador);
					void suscripcion.remove().catch(() => undefined);
				};
			})();
		}
		return () => {
			dejarToques();
			document.removeEventListener('focusin', traerAlaVista);
			document.removeEventListener('visibilitychange', alHacerseVisible);
			document.removeEventListener('visibilitychange', alCambiarMusica);
			dejarDeEscuchar();
			dejarMovimiento();
			dejarDeVigilar();
			dejarDeVigilarCopias();
			dejarDeVigilarActualizaciones();
			dejarDeEscucharAvisos();
			quitarAtras?.();
		};
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>
<RouteAnnouncer />
<div class="app-shell">
	<div class="franja-superior" aria-hidden="true"></div>
	{#if esRaiz(page.url.pathname)}
		<BordeDeMantel />
	{/if}
	<main>
		<!-- Al ir de una ficha a otra del mismo tipo, SvelteKit reusa el componente y mostraría los datos de la anterior. -->
		{#key page.url.pathname}
			{#key remontaje}
				{@render children()}
			{/key}
		{/key}
	</main>
	<p class="aviso-atras">{avisoAtras}</p>
	<div id="live-polite" aria-live="polite" aria-atomic="true" class="sr-only"></div>
	<div
		id="live-assertive"
		aria-live="assertive"
		aria-atomic="true"
		role="alert"
		class="sr-only"
	></div>
	<AvisoVisible />
	<FestejoDeMiga />
	<BarraDePestanas
		seccionActiva={nombreDeSeccion(page.url.pathname)}
		rutaActual={page.url.pathname}
	/>
</div>

<style>
	main {
		max-width: 48rem;
		min-height: 100vh;
		margin: 0 auto;
		padding: calc(1.5rem + env(safe-area-inset-top)) 1rem
			max(6rem, var(--espacio-barra-pestanas, 6rem));
	}

	/* Oculto a la vista: el aviso se anuncia por la región global. */
	.aviso-atras {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* La WebView dibuja bajo la barra de estado: sin esta franja, el texto que
	   se desplaza hacia arriba pasa por debajo de la hora y los iconos. */
	.franja-superior {
		position: fixed;
		inset: 0 0 auto;
		z-index: 10;
		height: env(safe-area-inset-top);
		background: var(--color-surface);
		view-transition-name: franja-arriba;
	}
</style>
