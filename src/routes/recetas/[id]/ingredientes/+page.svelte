<script lang="ts">
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import EdicionDeReceta from '$lib/componentes/EdicionDeReceta.svelte';
	import FormularioDeLinea from '$lib/componentes/FormularioDeLinea.svelte';
	import LineasDeReceta from '$lib/componentes/LineasDeReceta.svelte';
	import {
		agregarLinea,
		cambiarLinea,
		eliminarLinea,
		listarLineas,
		obtenerAjustes,
		opcionesDeIngredientes,
		type LineaConIngrediente,
		type OpcionDeIngrediente
	} from '$lib/datos/consultas';
	import { textoDeCantidad } from '$lib/dominio/recetario';
	import type { Medidas, Unidad } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let recetaId = $derived(page.params.id ?? '');
	let marco = $state<EdicionDeReceta>();
	let ingredientes = $state<OpcionDeIngrediente[]>([]);
	let lineas = $state<LineaConIngrediente[]>([]);
	let uso = $state<Medidas['uso']>('ambas');

	async function cargarLineas() {
		const [opciones, lineasCargadas, ajustes] = await Promise.all([
			opcionesDeIngredientes(undefined, recetaId),
			listarLineas(undefined, recetaId),
			obtenerAjustes()
		]);
		ingredientes = opciones;
		lineas = lineasCargadas;
		uso = ajustes.medidas?.uso ?? 'ambas';
	}

	async function agregar(
		ingredienteId: string,
		cantidad: number,
		unidad: Unidad,
		gramosPorTaza?: number,
		esReceta?: true
	) {
		await agregarLinea(
			undefined,
			recetaId,
			ingredienteId,
			cantidad,
			unidad,
			undefined,
			gramosPorTaza,
			esReceta
		);
		await marco?.recargar();
		const linea = lineas[lineas.length - 1];
		avisar(
			M.recetas.anuncioAgregadaLinea(
				linea?.nombre,
				linea ? textoDeCantidad(linea.cantidad, linea.unidad) : textoDeCantidad(cantidad, unidad),
				marco?.precioParaAnuncio() ?? ''
			)
		);
		sonido.reproducir('agregado');
	}

	async function cambiar(
		lineaId: string,
		cantidad: number,
		unidad: Unidad,
		gramosPorTaza?: number
	) {
		const linea = lineas.find((item) => item.id === lineaId);
		await cambiarLinea(undefined, lineaId, cantidad, unidad, gramosPorTaza);
		await marco?.recargar();
		avisar(
			M.recetas.anuncioCambiadaLinea(
				linea?.nombre ?? '',
				textoDeCantidad(cantidad, unidad),
				marco?.precioParaAnuncio() ?? ''
			)
		);
		sonido.reproducir('guardado');
	}

	async function quitar(lineaId: string) {
		const linea = lineas.find((item) => item.id === lineaId);
		await eliminarLinea(undefined, lineaId);
		await marco?.recargar();
		avisar(M.recetas.anuncioQuitadaLinea(linea?.nombre, marco?.precioParaAnuncio() ?? ''));
		sonido.reproducir('quitado');
	}
</script>

<EdicionDeReceta
	bind:this={marco}
	{recetaId}
	titulo={M.recetas.tituloIngredientesDe}
	alCargar={cargarLineas}
>
	<LineasDeReceta
		{lineas}
		{uso}
		onCambiar={cambiar}
		onQuitar={quitar}
		onEnfocarAgregar={() => document.getElementById('boton-agregar-linea')?.focus()}
		alFallar={() => sonido.reproducir('error')}
	/>
	<FormularioDeLinea
		{ingredientes}
		{uso}
		onAgregado={agregar}
		alFallar={() => sonido.reproducir('error')}
	/>
</EdicionDeReceta>
