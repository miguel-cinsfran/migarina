<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { sonido } from '$lib/sonido/sonido';
	import { tecladoAbierto } from '$lib/interfaz/teclado';
	import { tocar } from '$lib/interfaz/toque';
	import { M } from '$lib/mensajes/ui';
	import { SECCIONES, type Seccion } from '$lib/navegacion/secciones';
	import { onMount } from 'svelte';
	import Casa from './iconos/Casa.svelte';
	import Carrito from './iconos/Carrito.svelte';
	import Olla from './iconos/Olla.svelte';
	import Engranaje from './iconos/Engranaje.svelte';
	import Portapapeles from './iconos/Portapapeles.svelte';

	let {
		seccionActiva = M.barra.nombres.inicio,
		rutaActual = ''
	}: { seccionActiva?: string; rutaActual?: string } = $props();

	// La pestaña activa solo no hace nada en la portada de su sección: desde
	// una pantalla interna lleva de vuelta a la lista, como en Android.
	function irASeccion(seccion: Seccion, seleccionada: boolean) {
		if (seleccionada && rutaActual === seccion.ruta) return;
		sonido.reproducir('seccion');
		void goto(resolve(seccion.ruta as '/recetas')).catch(() => undefined);
	}

	// Con el teclado abierto la barra fija tapa el contenido, así que se
	// oculta hasta que la ventana vuelve a su altura.
	let tecladoVisible = $state(false);
	let altoBarra = $state(0);
	let alturaMaxima = 0;
	let barra: HTMLElement;

	function alCambiarTamano() {
		const actual = window.innerHeight;
		if (actual > alturaMaxima) alturaMaxima = actual;
		tecladoVisible = tecladoAbierto(actual, alturaMaxima);
	}

	onMount(() => {
		alturaMaxima = window.innerHeight;
		window.addEventListener('resize', alCambiarTamano);
		return () => window.removeEventListener('resize', alCambiarTamano);
	});

	// El contenido y el foco necesitan el alto real: con letra grande la barra
	// crece y un relleno fijo vuelve a tapar el final de la pantalla.
	$effect(() => {
		const estilo = document.documentElement.style;
		if (altoBarra > 0 && !tecladoVisible) {
			const espacio = ['calc(', `${altoBarra}px`, '+', '1.5rem)'].join(' ');
			estilo.setProperty('--alto-barra-pestanas', `${altoBarra}px`);
			estilo.setProperty('--espacio-barra-pestanas', espacio);
		} else if (tecladoVisible) {
			// La barra está oculta: reservarle lugar corre la página al tocar un
			// botón pegado al teclado, y el toque se pierde.
			estilo.removeProperty('--alto-barra-pestanas');
			estilo.setProperty('--espacio-barra-pestanas', '1rem');
		} else {
			estilo.removeProperty('--alto-barra-pestanas');
			estilo.removeProperty('--espacio-barra-pestanas');
		}
	});

	let seccionAnterior: string | undefined;

	$effect(() => {
		const activa = seccionActiva;
		if (seccionAnterior !== undefined && seccionAnterior !== activa && barra) {
			const boton = barra.querySelector<HTMLElement>('button.seleccionada');
			if (boton && !boton.hasAttribute('data-tocado')) tocar(boton);
		}
		seccionAnterior = activa;
	});
</script>

<nav
	bind:this={barra}
	class="barra"
	aria-label={M.barra.etiquetaSecciones}
	hidden={tecladoVisible}
	bind:clientHeight={altoBarra}
	style="view-transition-name: barra-pestanas"
>
	<ul>
		{#each SECCIONES as seccion (seccion.ruta)}
			{@const nombre = M.barra.nombres[seccion.clave]}
			{@const seleccionada = nombre === seccionActiva}
			<li>
				<button
					type="button"
					aria-label={M.barra.nombrePestana(nombre, seleccionada)}
					aria-roledescription={M.barra.descripcionPestana}
					class:seleccionada
					onclick={() => irASeccion(seccion, seleccionada)}
				>
					{#if seccion.clave === 'inicio'}
						<Casa tamano="1.75em" relleno={seleccionada} />
					{:else if seccion.clave === 'pedidos'}
						<Portapapeles tamano="1.75em" relleno={seleccionada} />
					{:else if seccion.clave === 'recetas'}
						<Olla tamano="1.75em" relleno={seleccionada} />
					{:else if seccion.clave === 'compras'}
						<Carrito tamano="1.75em" relleno={seleccionada} />
					{:else}
						<Engranaje tamano="1.75em" relleno={seleccionada} />
					{/if}
					<span class="etiqueta">{nombre}</span>
				</button>
			</li>
		{/each}
	</ul>
</nav>

<style>
	.barra {
		position: fixed;
		bottom: 0;
		left: 0;
		z-index: 10;
		width: 100%;
		border-top: 1px solid var(--color-borde);
		background: var(--color-surface-raised);
	}

	/* Cada sección mide lo que su nombre necesita: en columnas iguales,
	   Configuración no entra a 14 px en un teléfono angosto. */
	ul {
		display: flex;
		max-width: 48rem;
		margin: 0 auto;
		padding: 0.25rem 0.5rem calc(0.25rem + env(safe-area-inset-bottom));
		list-style: none;
	}

	li {
		flex: 1 1 auto;
	}

	/* En el teléfono, ícono arriba y nombre abajo: con cinco secciones, al
	   lado no entran. */
	button {
		display: flex;
		flex-direction: column;
		width: 100%;
		min-width: 44px;
		min-height: 44px;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		padding: 0.3rem 0.15rem;
		height: 100%;
		border: 0;
		border-top: 3px solid transparent;
		color: var(--color-text-secondary);
		font-size: 0.875rem;
		font-weight: 500;
		line-height: 1.1;
		text-align: center;
		text-decoration: none;
	}

	.etiqueta {
		hyphens: auto;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}

	button.seleccionada {
		border-top-color: var(--color-accent);
		color: var(--color-accent);
		font-weight: 700;
	}

	@media (max-width: 24rem) {
		ul {
			padding-inline: 0.25rem;
		}

		button {
			padding-inline: 0;
		}
	}

	@media (min-width: 30rem) {
		button {
			flex-direction: row;
			gap: 0.4rem;
		}
	}
</style>
