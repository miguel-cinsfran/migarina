<script lang="ts">
	import { onMount } from 'svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { M } from '$lib/mensajes/ui';
	import { mostrarAMiga } from '$lib/miga/presencia';
	import { AJUSTES } from '$lib/preferencias/ajustes';
	import { sincronizarRecordatorios } from '$lib/recordatorios/recordatorios';
	import { type Evento } from '$lib/sonido/eventos';
	import { sonido } from '$lib/sonido/sonido';
	import DeslizadorVolumen from './DeslizadorVolumen.svelte';
	import FilaInterruptor from './FilaInterruptor.svelte';
	import GrupoDeOpciones from './GrupoDeOpciones.svelte';

	type InterruptorMiga = 'sonidos' | 'anunciarGestos';
	type MovimientoMiga = 'sola' | 'toque' | 'quieta';

	let estado = $state({
		mostrar: AJUSTES.miga.mostrar.leer(),
		sonidos: AJUSTES.miga.sonidos.leer(),
		volumen: AJUSTES.miga.volumen.leer(),
		anunciarGestos: AJUSTES.miga.anunciarGestos.leer()
	});
	let movimiento = $state<string>(AJUSTES.miga.movimiento.leer());

	onMount(() => {
		estado = {
			mostrar: AJUSTES.miga.mostrar.leer(),
			sonidos: AJUSTES.miga.sonidos.leer(),
			volumen: AJUSTES.miga.volumen.leer(),
			anunciarGestos: AJUSTES.miga.anunciarGestos.leer()
		};
		movimiento = AJUSTES.miga.movimiento.leer();
	});

	const opciones = [
		{
			valor: 'sola',
			etiqueta: M.ajustes.miga.movimiento.solaEtiqueta,
			descripcion: M.ajustes.miga.movimiento.solaDescripcion
		},
		{
			valor: 'toque',
			etiqueta: M.ajustes.miga.movimiento.toqueEtiqueta,
			descripcion: M.ajustes.miga.movimiento.toqueDescripcion
		},
		{
			valor: 'quieta',
			etiqueta: M.ajustes.miga.movimiento.quietaEtiqueta,
			descripcion: M.ajustes.miga.movimiento.quietaDescripcion
		}
	];

	function cambiarMostrar(valor: boolean) {
		estado.mostrar = valor;
		mostrarAMiga(valor);
		void sincronizarRecordatorios();
		avisar(valor ? M.ajustes.miga.avisoSeMuestra : M.ajustes.miga.avisoNoSeMuestra);
		if (valor && AJUSTES.miga.sonidos.leer()) sonido.muestra('mascota');
		else sonido.reproducir('ajuste');
	}

	function alternar(clave: InterruptorMiga, valor: boolean, muestra?: Evento) {
		estado[clave] = valor;
		AJUSTES.miga[clave].guardar(valor);
		if (valor && muestra) sonido.muestra(muestra);
	}

	function cambiarVolumen(valor: number) {
		estado.volumen = valor;
		AJUSTES.miga.volumen.guardar(valor);
		sonido.muestra('mascota');
	}

	function etiquetaDe(preferencia: MovimientoMiga): string {
		if (preferencia === 'sola') return M.ajustes.miga.movimiento.solaEtiqueta;
		if (preferencia === 'toque') return M.ajustes.miga.movimiento.toqueEtiqueta;
		return M.ajustes.miga.movimiento.quietaEtiqueta;
	}

	function elegirMovimiento(nuevo: string) {
		const preferencia = nuevo as MovimientoMiga;
		AJUSTES.miga.movimiento.guardar(preferencia);
		sonido.reproducir('ajuste');
		avisar(M.ajustes.miga.movimientoElegido(etiquetaDe(preferencia)));
	}
</script>

<div class="ajustes">
	<div class="bloque">
		<FilaInterruptor
			nombre={M.ajustes.miga.mostrar}
			activado={estado.mostrar}
			alCambiar={cambiarMostrar}
		/>
	</div>
	{#if estado.mostrar}
		<div class="bloque">
			<FilaInterruptor
				nombre={M.ajustes.miga.sonidos}
				activado={estado.sonidos}
				alCambiar={(valor) => alternar('sonidos', valor, 'mascota')}
			/>
			<DeslizadorVolumen
				nombre={M.ajustes.miga.volumen}
				valor={estado.volumen}
				alSoltar={cambiarVolumen}
			/>
		</div>
		<div class="bloque">
			<FilaInterruptor
				nombre={M.ajustes.miga.anunciarGestos}
				activado={estado.anunciarGestos}
				alCambiar={(valor) => alternar('anunciarGestos', valor)}
			/>
		</div>
		<GrupoDeOpciones
			leyenda={M.ajustes.miga.movimiento.leyenda}
			nombre="miga-movimiento"
			{opciones}
			bind:valor={movimiento}
			alCambiar={elegirMovimiento}
		/>
	{/if}
</div>

<style>
	.ajustes {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}
</style>
