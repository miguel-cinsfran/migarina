<script lang="ts">
	import { tick } from 'svelte';
	import { interpretarCantidad } from '$lib/dominio/entrada';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';
	import Calculadora from './iconos/Calculadora.svelte';

	let {
		recetas,
		valores = $bindable({}),
		onCalcular,
		alFallar
	}: {
		recetas: { id: string; nombre: string; piezas: number }[];
		valores?: Record<string, string>;
		onCalcular: (tandas: { recetaId: string; tandas: number }[]) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	let errores = $state<Record<string, string>>({});

	// El enlace directo a valores[id] falla si la clave falta: cada
	// receta tiene su texto desde antes del primer dibujo, valga vacío.
	$effect.pre(() => {
		for (const receta of recetas) {
			if (typeof valores[receta.id] !== 'string') valores[receta.id] = '';
		}
	});

	function idCampo(id: string): string {
		return `tandas-${id}`;
	}

	function idDescripcion(id: string): string {
		return `tandas-${id}-descripcion`;
	}

	// CampoNumerico solo cuelga el mensaje de error: las piezas por tanda
	// quedan asociadas a mano para que el lector las anuncie con el campo.
	$effect(() => {
		for (const receta of recetas) {
			const campo = document.getElementById(idCampo(receta.id));
			if (!campo) continue;
			const ids = [idDescripcion(receta.id)];
			if (errores[receta.id]) ids.push(`${idCampo(receta.id)}-error`);
			campo.setAttribute('aria-describedby', ids.join(' '));
		}
	});

	async function calcular(evento: SubmitEvent) {
		evento.preventDefault();
		const nuevos: Record<string, string> = {};
		const tandas: { recetaId: string; tandas: number }[] = [];
		for (const receta of recetas) {
			const texto = (valores[receta.id] ?? '').trim();
			if (texto === '') continue;
			const cantidad = interpretarCantidad(texto);
			if (cantidad === null) nuevos[receta.id] = M.mercado.errorTandas;
			else tandas.push({ recetaId: receta.id, tandas: cantidad });
		}
		errores = nuevos;
		if (Object.keys(nuevos).length > 0) {
			alFallar?.();
			await tick();
			document.getElementById(idCampo(Object.keys(nuevos)[0]))?.focus();
			return;
		}
		await onCalcular(tandas);
	}
</script>

{#if recetas.length === 0}
	<p>{M.mercado.sinRecetas}</p>
{:else}
	<form novalidate onsubmit={calcular} aria-label={M.mercado.etiquetaFormulario}>
		{#each recetas as receta (receta.id)}
			<div class="tanda">
				<CampoNumerico
					etiqueta={M.mercado.etiquetaTandasDe(receta.nombre)}
					identificador={idCampo(receta.id)}
					teclado="decimal"
					bind:valor={valores[receta.id]}
					mensajeError={errores[receta.id] ?? ''}
				/>
				<p id={idDescripcion(receta.id)} class="descripcion" aria-hidden="true">
					{M.mercado.piezasPorTanda(receta.piezas)}
				</p>
			</div>
		{/each}
		<button type="submit" class="boton-principal"
			><Calculadora tamano="1.25em" />{M.mercado.botonCalcular}</button
		>
	</form>
{/if}

<style>
	form {
		display: grid;
		gap: 1rem;
	}

	p {
		margin: 0;
	}

	.tanda {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 5.5rem;
		column-gap: 0.75rem;
		row-gap: 0.35rem;
		align-items: start;
	}

	.tanda :global(.campo) {
		display: contents;
	}

	.tanda :global(label) {
		grid-column: 1;
		grid-row: 1;
		min-width: 0;
	}

	.tanda :global(input) {
		grid-column: 2;
		grid-row: 1 / span 2;
		width: 100%;
		min-height: 44px;
	}

	.descripcion {
		grid-column: 1;
		grid-row: 2;
		color: var(--color-text-secondary);
		font-size: 0.9375rem;
	}

	.tanda :global(.error) {
		grid-column: 1 / -1;
		grid-row: 3;
	}
</style>
