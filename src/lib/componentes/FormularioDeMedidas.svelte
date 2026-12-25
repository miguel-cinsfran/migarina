<script lang="ts">
	import { tick } from 'svelte';
	import { interpretarCantidad } from '$lib/dominio/entrada';
	import { MEDIDAS_DE_FABRICA } from '$lib/dominio/medidas';
	import type { Medidas } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import CampoNumerico from './CampoNumerico.svelte';
	import GrupoDeOpciones from './GrupoDeOpciones.svelte';

	let {
		medidas,
		onGuardado
	}: {
		medidas: Medidas;
		onGuardado: (medidas: Medidas) => void | Promise<void>;
	} = $props();

	let uso = $state<string>(MEDIDAS_DE_FABRICA.uso);
	let taza = $state('');
	let cucharada = $state('');
	let cucharadita = $state('');
	let anterior: Medidas | undefined;
	$effect.pre(() => {
		if (
			anterior !== undefined &&
			(taza !== String(anterior.tazaMl) ||
				cucharada !== String(anterior.cucharadaMl) ||
				cucharadita !== String(anterior.cucharaditaMl) ||
				uso !== anterior.uso)
		)
			return;
		anterior = medidas;
		uso = medidas.uso;
		taza = String(medidas.tazaMl);
		cucharada = String(medidas.cucharadaMl);
		cucharadita = String(medidas.cucharaditaMl);
	});
	let errores = $state<Record<string, string>>({});
	let botonFabrica = $state<HTMLButtonElement>();

	const opciones = [
		{ valor: 'gramos', etiqueta: M.medidas.opcionGramos },
		{ valor: 'tazas', etiqueta: M.medidas.opcionTazas },
		{ valor: 'ambas', etiqueta: M.medidas.opcionAmbas }
	];

	async function guardar() {
		const tazaMl = interpretarCantidad(taza);
		const cucharadaMl = interpretarCantidad(cucharada);
		const cucharaditaMl = interpretarCantidad(cucharadita);
		const nuevos: Record<string, string> = {};
		if (tazaMl === null) nuevos['taza-ml'] = M.comun.errorCantidadPositiva;
		if (cucharadaMl === null) nuevos['cucharada-ml'] = M.comun.errorCantidadPositiva;
		if (cucharaditaMl === null) nuevos['cucharadita-ml'] = M.comun.errorCantidadPositiva;
		errores = nuevos;
		const primero = ['taza-ml', 'cucharada-ml', 'cucharadita-ml'].find((id) => nuevos[id]);
		if (primero) {
			sonido.reproducir('error');
			await tick();
			document.getElementById(primero)?.focus();
			return;
		}
		await onGuardado({
			tazaMl: tazaMl ?? 0,
			cucharadaMl: cucharadaMl ?? 0,
			cucharaditaMl: cucharaditaMl ?? 0,
			uso: uso as Medidas['uso']
		});
	}

	async function usarFabrica() {
		taza = String(MEDIDAS_DE_FABRICA.tazaMl);
		cucharada = String(MEDIDAS_DE_FABRICA.cucharadaMl);
		cucharadita = String(MEDIDAS_DE_FABRICA.cucharaditaMl);
		errores = {};
		await onGuardado({ ...MEDIDAS_DE_FABRICA, uso: uso as Medidas['uso'] });
		await tick();
		botonFabrica?.focus();
	}
</script>

<form
	novalidate
	onsubmit={(evento) => {
		evento.preventDefault();
		void guardar();
	}}
>
	<GrupoDeOpciones
		leyenda={M.medidas.leyendaUso}
		nombre="uso-medidas"
		{opciones}
		bind:valor={uso}
	/>
	<CampoNumerico
		etiqueta={M.medidas.etiquetaTazaMl}
		identificador="taza-ml"
		teclado="decimal"
		bind:valor={taza}
		mensajeError={errores['taza-ml'] ?? ''}
	/>
	<CampoNumerico
		etiqueta={M.medidas.etiquetaCucharadaMl}
		identificador="cucharada-ml"
		teclado="decimal"
		bind:valor={cucharada}
		mensajeError={errores['cucharada-ml'] ?? ''}
	/>
	<CampoNumerico
		etiqueta={M.medidas.etiquetaCucharaditaMl}
		identificador="cucharadita-ml"
		teclado="decimal"
		bind:valor={cucharadita}
		mensajeError={errores['cucharadita-ml'] ?? ''}
	/>
	<button type="submit" class="boton-principal">{M.comun.botonGuardarCambios}</button>
	<button
		bind:this={botonFabrica}
		type="button"
		class="boton-secundario"
		onclick={() => void usarFabrica()}>{M.medidas.botonFabrica}</button
	>
</form>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
</style>
