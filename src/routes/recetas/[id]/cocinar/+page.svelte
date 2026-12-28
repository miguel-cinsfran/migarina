<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarEncabezado, enfocarLlegada } from '$lib/a11y/foco';
	import { anunciarPolite } from '$lib/a11y/live-region';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import CantidadAPreparar from '$lib/componentes/CantidadAPreparar.svelte';
	import {
		borrarSesion,
		guardarSesion,
		leerSesion,
		sesionConTandas,
		type Sesion
	} from '$lib/cocina/sesion';
	import {
		detenerTemporizador,
		fijarRecetaActual,
		iniciarTemporizador,
		temporizador,
		textoDelTemporizador
	} from '$lib/cocina/temporizador.svelte';
	import { listarLineas, listarRecetas, obtenerAjustes, obtenerReceta } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { MEDIDAS_DE_FABRICA } from '$lib/dominio/medidas';
	import { tandasDeAdentro } from '$lib/dominio/recetas-dentro';
	import {
		duracionesDelPaso,
		pasosDePreparacion,
		textoDeIngrediente,
		textoDeRestante
	} from '$lib/dominio/recetario';
	import { escalarLineas, piezasEscaladas } from '$lib/dominio/tandas';
	import { M } from '$lib/mensajes/ui';
	import { anteriores } from '$lib/navegacion/recorrido';
	import { sonido } from '$lib/sonido/sonido';

	const id = page.params.id ?? '';
	const cocinaViva = enVivo(`cocina-receta-${id}`, async () => {
		const receta = await obtenerReceta(undefined, id);
		if (!receta) return null;
		const [lineasGuardadas, recetasGuardadas, ajustes] = await Promise.all([
			listarLineas(undefined, id),
			listarRecetas(),
			obtenerAjustes()
		]);
		const recetas = new Map(recetasGuardadas.map((item) => [item.id, item]));
		const lineas = lineasGuardadas.map((linea) => {
			const interior = linea.esReceta ? recetas.get(linea.ingredienteId) : undefined;
			return interior ? { ...linea, nombre: interior.nombre } : linea;
		});
		return { receta, lineas, recetas, medidas: ajustes.medidas ?? MEDIDAS_DE_FABRICA };
	});

	const ultima = anteriores[anteriores.length - 1];
	const idDeAfuera = ultima?.ruta.match(/^\/recetas\/([^/]+)\/cocinar$/)?.[1];
	const destinoAfuera = idDeAfuera && idDeAfuera !== id ? `/recetas/${idDeAfuera}/cocinar` : null;
	const nombreAfuera = destinoAfuera ? ultima.nombre || M.cocina.tituloDefecto : '';

	const crudo = page.url.searchParams.get('tandas');
	const numero = crudo === null || crudo.trim() === '' ? NaN : Number(crudo);
	const pedidas = Number.isFinite(numero) && numero > 0 && numero <= 1000 ? numero : null;
	const sesionLeida = leerSesion(id, Date.now());
	const inicio = sesionConTandas(sesionLeida, pedidas);
	if (inicio.sesion !== sesionLeida) guardarSesion(id, inicio.sesion);

	let sesion = $state(inicio.sesion);
	let conservada = $state(inicio.conservada);
	let tandas = $derived(sesion.tandas);
	let receta = $derived(cocinaViva.valor?.receta);
	let lineas = $derived(escalarLineas(cocinaViva.valor?.lineas ?? [], tandas));
	let pasos = $derived(pasosDePreparacion(receta?.preparacion ?? ''));
	let noEncontrada = $derived(cocinaViva.valor === null);
	let indice = $derived(Math.min(sesion.indice, Math.max(0, pasos.length - 1)));
	let marcados = $derived(sesion.marcados);
	let hayProgreso = $derived(indice > 0 || marcados.length > 0);
	let duraciones = $derived(duracionesDelPaso(pasos[indice] ?? ''));
	let focoPuesto = false;

	function actualizarSesion(cambios: Partial<Sesion>) {
		sesion = { ...sesion, ...cambios, tocadoEn: Date.now() };
		guardarSesion(id, sesion);
	}

	function alternarMarcado(lineaId: string, marcado: boolean) {
		const nuevos = marcado
			? [...sesion.marcados, lineaId]
			: sesion.marcados.filter((otro) => otro !== lineaId);
		actualizarSesion({ marcados: nuevos });
		sonido.reproducir(marcado ? 'marcado' : 'desmarcado');
	}

	function cambiarCantidad(nuevas: number) {
		conservada = false;
		actualizarSesion({ tandas: nuevas, marcados: [] });
		sonido.reproducir('calculado');
		avisar(M.recetas.anuncioOtraCantidad(nuevas, piezasEscaladas(receta?.piezas ?? 0, nuevas)));
	}

	function iniciar(duracion: { ms: number; texto: string }) {
		if (receta) iniciarTemporizador({ recetaId: id, receta: receta.nombre }, duracion);
	}

	function reiniciar() {
		conservada = false;
		sonido.reproducir('nuevo');
		actualizarSesion({ indice: 0, marcados: [] });
		anunciarPolite(M.cocina.reiniciada);
		void tick().then(() => enfocarEncabezado());
	}

	$effect(() => {
		fijarRecetaActual(id);
		return () => fijarRecetaActual('');
	});

	$effect(() => {
		if (focoPuesto || !(receta || noEncontrada)) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	function pasoAnterior() {
		if (indice === 0) {
			avisar(M.cocina.primerPaso);
			return;
		}
		actualizarSesion({ indice: indice - 1 });
		sonido.reproducir('paso');
		anunciarPolite(M.cocina.paso(indice + 1, pasos.length, pasos[indice]));
	}

	async function pasoSiguiente() {
		if (indice === pasos.length - 1) {
			borrarSesion(id);
			sonido.reproducir('terminado');
			avisar(M.cocina.terminada);
			await goto(resolve(`/recetas/${id}` as '/recetas'));
			return;
		}
		actualizarSesion({ indice: indice + 1 });
		sonido.reproducir('paso');
		anunciarPolite(M.cocina.paso(indice + 1, pasos.length, pasos[indice]));
	}

	onMount(() => {
		let sentinela: WakeLockSentinel | null = null;
		let vivo = true;

		async function pedirPantalla() {
			if (!('wakeLock' in navigator)) return;
			try {
				const concedida = await navigator.wakeLock.request('screen');
				if (vivo) sentinela = concedida;
				else void concedida.release().catch(() => undefined);
			} catch {
				return;
			}
		}

		function alCambiarVisibilidad() {
			if (document.visibilityState === 'visible') void pedirPantalla();
		}

		void pedirPantalla();
		document.addEventListener('visibilitychange', alCambiarVisibilidad);
		return () => {
			vivo = false;
			document.removeEventListener('visibilitychange', alCambiarVisibilidad);
			void sentinela?.release().catch(() => undefined);
		};
	});
</script>

<svelte:head
	><title
		>{noEncontrada
			? M.recetas.noEncontradaTitulo
			: receta
				? M.cocina.titulo(receta.nombre)
				: M.cocina.tituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	<BotonVolver
		destino={destinoAfuera ?? `/recetas/${id}`}
		seccion={destinoAfuera ? nombreAfuera : (receta?.nombre ?? M.barra.nombres.recetas)}
	/>
	{#if noEncontrada}
		<h1 tabindex="-1">{M.recetas.noEncontradaTitulo}</h1>
		<p>{M.recetas.noEncontradaTexto}</p>
	{:else if receta}
		<h1 tabindex="-1">{M.cocina.titulo(receta.nombre)}</h1>
		{#if conservada}
			<p>{M.cocina.yaEstabasPreparando(tandas)}</p>
		{/if}
		<CantidadAPreparar {tandas} alCambiar={cambiarCantidad} />
		{#if receta.rinde}
			<p>
				{M.soloDentro.paraTandas(
					tandas,
					Math.round(receta.rinde.cantidad * tandas * 100) / 100,
					receta.rinde.unidad
				)}
			</p>
		{:else}
			<p>{M.cocina.paraTandas(M.mercado.tandas(tandas), piezasEscaladas(receta.piezas, tandas))}</p>
		{/if}
		{#snippet ingredientes()}
			<section aria-labelledby="ingredientes-de-la-cocina">
				<h2 id="ingredientes-de-la-cocina">{M.cocina.ingredientesTitulo}</h2>
				{#if lineas.length === 0}
					<p>{M.recetas.verSinIngredientes}</p>
				{:else}
					<ul class="bloque">
						{#each lineas as linea (linea.id)}
							{@const interior = linea.esReceta
								? cocinaViva.valor!.recetas.get(linea.ingredienteId)
								: undefined}
							{@const preparar = interior
								? tandasDeAdentro(linea.cantidad, linea.unidad, interior, cocinaViva.valor!.medidas)
								: null}
							<li class="fila-de-casilla" class:renglon-de-adentro={preparar !== null}>
								<div class="casilla">
									<input
										id={`cocina-${linea.id}`}
										type="checkbox"
										checked={marcados.includes(linea.id)}
										onchange={(evento) => alternarMarcado(linea.id, evento.currentTarget.checked)}
									/>
									<label for={`cocina-${linea.id}`}
										>{textoDeIngrediente(linea.cantidad, linea.unidad, linea.nombre)}</label
									>
								</div>
								{#if preparar !== null}
									<a
										class="enlace-preparar"
										href={resolve(
											`/recetas/${linea.ingredienteId}/cocinar?tandas=${preparar}` as '/recetas'
										)}
										onclick={() => sonido.reproducir('abrir')}
										>{M.soloDentro.prepararDe(linea.nombre)}</a
									>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		{/snippet}
		<!-- El paso va arriba porque es lo que se consulta con las manos ocupadas. Sin
		     pasos, su aviso no le gana el lugar a los ingredientes. -->
		{#if pasos.length === 0}{@render ingredientes()}{/if}
		<section aria-labelledby="pasos-de-la-cocina">
			<h2 id="pasos-de-la-cocina">{M.cocina.pasosTitulo}</h2>
			{#if pasos.length === 0}
				<p>{M.cocina.sinPasos}</p>
			{:else}
				<p class="paso">{M.cocina.paso(indice + 1, pasos.length, pasos[indice])}</p>
				{#if duraciones.length > 0}
					<div class="temporizadores">
						{#each duraciones as duracion (duracion.ms)}
							<button type="button" class="boton-secundario" onclick={() => iniciar(duracion)}
								>{M.cocina.botonTemporizador(duracion.texto)}</button
							>
						{/each}
					</div>
				{/if}
				{#if temporizador.estado !== 'inactivo'}
					{#if temporizador.estado === 'corriendo'}
						<p>
							{temporizador.recetaId === id
								? M.cocina.faltan(textoDeRestante(temporizador.resta))
								: M.cocina.faltanDe(textoDeRestante(temporizador.resta), temporizador.receta)}
						</p>
					{:else if temporizador.estado === 'terminado'}
						<p>{M.cocina.temporizadorTerminado(textoDelTemporizador())}</p>
					{/if}
					<button type="button" class="boton-secundario" onclick={detenerTemporizador}
						>{M.cocina.botonDetener}</button
					>
				{/if}
				<div class="fila-de-botones">
					<button type="button" class="boton-secundario" onclick={pasoAnterior}
						>{M.cocina.botonAnterior}</button
					>
					<button type="button" class="boton-principal" onclick={pasoSiguiente}
						>{indice === pasos.length - 1
							? M.cocina.botonTerminar
							: M.cocina.botonSiguiente}</button
					>
				</div>
			{/if}
		</section>
		{#if pasos.length > 0}{@render ingredientes()}{/if}
		<!-- Va al final porque aparece al usar la página: más arriba correría lo que se está tocando. -->
		{#if hayProgreso}
			<button type="button" class="boton-secundario" onclick={reiniciar}
				>{M.cocina.botonReiniciar}</button
			>
		{/if}
	{:else}
		<h1 tabindex="-1">{M.cocina.tituloDefecto}</h1>
	{/if}
</div>

<style>
	h1,
	h2,
	p {
		margin: 0;
	}
	section {
		display: grid;
		gap: 0.6rem;
	}
	.paso {
		font-size: max(1.5rem, 18px);
		font-weight: 600;
		line-height: 1.35;
	}
	.temporizadores {
		display: grid;
		gap: 0.75rem;
	}
	.fila-de-casilla.renglon-de-adentro {
		display: grid;
		justify-items: start;
		gap: 0.25rem;
	}
	.casilla {
		display: flex;
		min-height: 44px;
		align-items: center;
		gap: 0.6rem;
	}

	.casilla label {
		display: flex;
		min-height: 44px;
		align-items: center;
	}
	.enlace-preparar {
		display: inline-flex;
		min-height: 44px;
		min-width: 44px;
		align-items: center;
		/* Empieza donde el nombre del ingrediente: el ancho de la casilla y su separación. */
		margin-left: calc(44px + 0.6rem);
		padding: 0.5rem 0.75rem 0.5rem 0;
		color: var(--color-accent);
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
</style>
