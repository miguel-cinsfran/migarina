<script lang="ts">
	import { tick } from 'svelte';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';
	import Papelera from './iconos/Papelera.svelte';

	let {
		etiqueta,
		pregunta,
		onEliminar,
		verificar,
		etiquetaAccesible,
		abierta = $bindable(false)
	}: {
		etiqueta: string;
		pregunta: string;
		onEliminar: () => void | Promise<void>;
		verificar?: () => Promise<string | null>;
		etiquetaAccesible?: string;
		abierta?: boolean;
	} = $props();
	let procesando = $state(false);
	let bloqueo = $state<string | null>(null);
	let referenciaEliminar = $state<HTMLButtonElement>();
	let referenciaPregunta = $state<HTMLParagraphElement>();
	let referenciaBloqueo = $state<HTMLParagraphElement>();

	async function pedir() {
		if (verificar) {
			const texto = await verificar();
			if (texto) {
				bloqueo = texto;
				abierta = false;
				sonido.reproducir('error');
				await tick();
				referenciaBloqueo?.focus();
				return;
			}
			bloqueo = null;
		}
		abierta = true;
		sonido.reproducir('pregunta');
		await tick();
		referenciaPregunta?.focus();
	}

	async function cancelar() {
		abierta = false;
		procesando = false;
		sonido.reproducir('cancelar');
		await tick();
		referenciaEliminar?.focus();
	}

	async function confirmar() {
		// La marca impide el doble disparo si se pulsa dos veces seguidas.
		if (procesando) return;
		procesando = true;
		try {
			await onEliminar();
		} catch (error) {
			procesando = false;
			throw error;
		}
	}

	// Con la pregunta abierta, el atrás del teléfono cancela igual que Cancelar.
	$effect(() => {
		if (!abierta) return;
		function alVolver(evento: Event) {
			evento.preventDefault();
			void cancelar();
		}
		window.addEventListener('volveratras', alVolver);
		return () => window.removeEventListener('volveratras', alVolver);
	});
</script>

<section class="eliminar" aria-label={etiqueta}>
	{#if abierta}
		<p bind:this={referenciaPregunta} tabindex="-1">
			{pregunta}
		</p>
		<div class="fila-de-botones">
			<button type="button" class="boton-secundario" onclick={cancelar}
				>{M.comun.botonCancelar}</button
			>
			<button
				type="button"
				class="boton-peligro-lleno"
				disabled={procesando ? true : undefined}
				onclick={confirmar}
			>
				<Papelera tamano="1.25em" />
				{M.comun.botonSiEliminar}
			</button>
		</div>
	{:else}
		{#if bloqueo}
			<p bind:this={referenciaBloqueo} tabindex="-1">{bloqueo}</p>
		{/if}
		<button
			bind:this={referenciaEliminar}
			type="button"
			class="boton-peligro"
			aria-label={etiquetaAccesible}
			onclick={pedir}
		>
			<Papelera tamano="1.25em" />
			{etiqueta}
		</button>
	{/if}
</section>

<style>
	.eliminar {
		display: grid;
		gap: 0.75rem;
	}

	p {
		margin: 0;
		line-height: 1.5;
	}
</style>
