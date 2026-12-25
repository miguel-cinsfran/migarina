<script lang="ts">
	import { tick } from 'svelte';
	import { interpretarPorcentaje } from '$lib/dominio/entrada';
	import type { ItemDeMercado } from '$lib/dominio/mercado';
	import { textoDeCantidadDeFamilia } from '$lib/dominio/recetario';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';

	let {
		ingredientes,
		valores = $bindable({}),
		onGuardar,
		alFallar
	}: {
		ingredientes: ItemDeMercado[];
		valores?: Record<string, string>;
		onGuardar: (enCasa: Record<string, number>) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	let errores = $state<Record<string, string>>({});

	// El enlace directo a valores[id] falla si la clave falta: cada
	// ingrediente tiene su texto desde antes del primer dibujo, valga vacío.
	$effect.pre(() => {
		for (const item of ingredientes) {
			if (typeof valores[item.ingredienteId] !== 'string') valores[item.ingredienteId] = '';
		}
	});

	function idCampo(id: string): string {
		return `en-casa-${id}`;
	}

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const nuevosErrores: Record<string, string> = {};
		const enCasa: Record<string, number> = {};
		for (const item of ingredientes) {
			const texto = (valores[item.ingredienteId] ?? '').trim();
			if (texto === '') continue;
			const cantidad = interpretarPorcentaje(texto);
			if (cantidad === null) nuevosErrores[item.ingredienteId] = M.mercado.errorCantidadValida;
			else enCasa[item.ingredienteId] = cantidad;
		}
		errores = nuevosErrores;
		if (Object.keys(nuevosErrores).length > 0) {
			alFallar?.();
			await tick();
			document.getElementById(idCampo(Object.keys(nuevosErrores)[0]))?.focus();
			return;
		}
		await onGuardar(enCasa);
	}
</script>

<form novalidate onsubmit={guardar}>
	{#each ingredientes as item (item.ingredienteId)}
		<CampoNumerico
			etiqueta={M.mercado.etiquetaEnCasa(item.nombre, item.familia)}
			identificador={idCampo(item.ingredienteId)}
			teclado="decimal"
			bind:valor={valores[item.ingredienteId]}
			mensajeError={errores[item.ingredienteId] ?? ''}
			ayuda={M.mercado.ayudaHacenFalta(textoDeCantidadDeFamilia(item.cantidad, item.familia))}
		/>
	{/each}
	<button type="submit" class="boton-principal">{M.mercado.botonGuardar}</button>
</form>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
</style>
