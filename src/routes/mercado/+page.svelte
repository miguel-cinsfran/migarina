<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarEncabezado, enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import ListaDelMercado from '$lib/componentes/ListaDelMercado.svelte';
	import SeleccionDeTandas from '$lib/componentes/SeleccionDeTandas.svelte';
	import Caja from '$lib/componentes/iconos/Caja.svelte';
	import Compartir from '$lib/componentes/iconos/Compartir.svelte';
	import {
		listaDelMercado,
		listarRecetasConPrecio,
		mercanciasDePedidosPendientes,
		obtenerAjustes,
		seVende,
		tandasDePedidosPendientes,
		type MercanciaDePedido
	} from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { interpretarCantidad } from '$lib/dominio/entrada';
	import type { NecesidadesDeCompra } from '$lib/dominio/mercado';
	import { loQueFaltaComprar } from '$lib/dominio/por-comprar';
	import { compartirTexto } from '$lib/interfaz/compartir';
	import {
		borrarListaGuardada,
		guardarListaGuardada,
		leerListaGuardada,
		type ListaGuardada
	} from '$lib/mercado/lista-guardada';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	const recetasVivas = enVivo('recetas', listarRecetasConPrecio);

	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let recetas = $derived(
		recetasVivas.valor?.filter(seVende).map((receta) => ({
			id: receta.id,
			nombre: receta.nombre,
			piezas: receta.piezas
		})) ?? []
	);
	const inicial = leerListaGuardada();
	let guardada = $state<ListaGuardada | null>(inicial);
	let valores = $state<Record<string, string>>({ ...(inicial?.tandas ?? {}) });
	let mercancias = $state<MercanciaDePedido[]>(inicial?.mercancias ?? []);
	let necesidades = $state<NecesidadesDeCompra | null>(null);
	let marcados = $state<Record<string, number>>({ ...(inicial?.marcados ?? {}) });
	let cargandoLista = $state(inicial !== null);
	let cambiandoTandas = $state(false);
	let preguntandoOtra = $state(false);
	let referenciaCambiarTandas = $state<HTMLButtonElement>();
	let referenciaEmpezarOtra = $state<HTMLButtonElement>();
	let referenciaPregunta = $state<HTMLParagraphElement>();

	let porComprar = $derived(
		necesidades ? loQueFaltaComprar(necesidades, guardada?.enCasa ?? {}) : null
	);
	let hayQuePerder = $derived(
		Object.keys(marcados).length > 0 ||
			(guardada !== null && Object.keys(guardada.enCasa).length > 0)
	);
	let hayAlgoParaComprar = $derived(
		porComprar !== null && (porComprar.items.length > 0 || mercancias.length > 0)
	);

	$effect(() => {
		const actuales = valores;
		const nuevos: Record<string, string> = {};
		for (const receta of recetas) {
			if (!(receta.id in actuales)) nuevos[receta.id] = '';
		}
		if (Object.keys(nuevos).length > 0) valores = { ...actuales, ...nuevos };
	});

	function tandasNoVacias(texto: Record<string, string>): Record<string, string> {
		return Object.fromEntries(
			Object.entries(texto).filter(([, cantidad]) => cantidad.trim() !== '')
		);
	}

	function pedidosDe(texto: Record<string, string>) {
		return Object.entries(texto)
			.map(([recetaId, cantidad]) => ({
				recetaId,
				tandas: interpretarCantidad(cantidad) ?? 0
			}))
			.filter((pedido) => pedido.tandas > 0);
	}

	async function recalcularDesdeGuardada(lista: ListaGuardada) {
		necesidades = await listaDelMercado(undefined, pedidosDe(lista.tandas));
		cargandoLista = false;
	}

	async function aplicarCalculo(
		tandasTexto: Record<string, string>,
		delPedido: MercanciaDePedido[]
	) {
		const neces = await listaDelMercado(undefined, pedidosDe(tandasTexto));
		valores = { ...tandasTexto };
		mercancias = delPedido;
		necesidades = neces;
		cargandoLista = false;
		cambiandoTandas = false;
		guardada = {
			tandas: tandasNoVacias(tandasTexto),
			mercancias: delPedido,
			enCasa: guardada?.enCasa ?? {},
			marcados: guardada?.marcados ?? {}
		};
		guardarListaGuardada(guardada);
		sonido.reproducir('calculado');
		await tick();
		document.getElementById('que-comprar')?.focus();
	}

	async function usarPendientes() {
		const [pendientes, delPedido] = await Promise.all([
			tandasDePedidosPendientes(),
			mercanciasDePedidosPendientes()
		]);
		const presentes = pendientes.filter((pendiente) =>
			recetas.some((receta) => receta.id === pendiente.recetaId)
		);
		if (presentes.length === 0 && delPedido.length === 0) {
			avisar(M.mercado.sinPendientes);
			return;
		}
		const nuevos: Record<string, string> = {};
		for (const receta of recetas) {
			const hallada = presentes.find((pendiente) => pendiente.recetaId === receta.id);
			nuevos[receta.id] = hallada ? M.mercado.tandasParaCampo(hallada.tandas) : '';
		}
		await aplicarCalculo(nuevos, delPedido);
		if (presentes.length > 0)
			avisar(
				M.mercado.tandasDePendientes(
					presentes.map((pendiente) => ({ nombre: pendiente.nombre, tandas: pendiente.tandas }))
				)
			);
	}

	async function calcular() {
		if (pedidosDe({ ...valores }).length === 0) {
			avisar(M.mercado.listaVacia);
			sonido.reproducir('error');
			return;
		}
		await aplicarCalculo({ ...valores }, []);
	}

	function alternarMarcado(clave: string, marcado: boolean, cantidad: number) {
		const nuevos = { ...marcados };
		if (marcado) nuevos[clave] = cantidad;
		else delete nuevos[clave];
		marcados = nuevos;
		if (guardada) {
			guardada = { ...guardada, marcados: nuevos };
			guardarListaGuardada(guardada);
		}
		sonido.reproducir(marcado ? 'marcado' : 'desmarcado');
	}

	async function abrirTandas() {
		valores = { ...(guardada?.tandas ?? {}) };
		cambiandoTandas = true;
		await tick();
		if (recetas.length > 0) document.getElementById(`tandas-${recetas[0].id}`)?.focus();
	}

	async function cancelarTandas() {
		if (!guardada) return;
		valores = { ...guardada.tandas };
		mercancias = guardada.mercancias;
		cambiandoTandas = false;
		sonido.reproducir('cancelar');
		await tick();
		referenciaCambiarTandas?.focus();
	}

	async function cancelarOtra() {
		preguntandoOtra = false;
		sonido.reproducir('cancelar');
		await tick();
		referenciaEmpezarOtra?.focus();
	}

	async function confirmarOtra() {
		borrarListaGuardada();
		guardada = null;
		necesidades = null;
		mercancias = [];
		marcados = {};
		cargandoLista = false;
		cambiandoTandas = false;
		preguntandoOtra = false;
		valores = {};
		sonido.reproducir('nuevo');
		await tick();
		enfocarEncabezado();
	}

	async function empezarOtra() {
		if (hayQuePerder) {
			preguntandoOtra = true;
			sonido.reproducir('pregunta');
			await tick();
			referenciaPregunta?.focus();
			return;
		}
		await confirmarOtra();
	}

	$effect(() => {
		if (!cambiandoTandas && !preguntandoOtra) return;
		function alVolver(evento: Event) {
			evento.preventDefault();
			if (preguntandoOtra) void cancelarOtra();
			else void cancelarTandas();
		}
		window.addEventListener('volveratras', alVolver);
		return () => window.removeEventListener('volveratras', alVolver);
	});

	async function compartir() {
		if (!porComprar || !moneda) return;
		const texto = M.mercado.textoParaCompartir(porComprar, moneda, mercancias);
		const salida = await compartirTexto(texto);
		if (salida === 'copiado' || salida === 'compartido') sonido.reproducir('compartido');
		if (salida === 'copiado') avisar(M.mercado.listaCopiada);
		else if (salida === 'fallo') {
			avisar(M.mercado.errorCompartir, 'error');
			sonido.reproducir('error');
		}
	}

	onMount(() => {
		void tick().then(() => enfocarLlegada());
		if (inicial) void recalcularDesdeGuardada(inicial);
	});
</script>

<svelte:head><title>{M.comun.tituloDe(M.mercado.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/compras" seccion={M.barra.nombres.compras} />
	<h1 tabindex="-1">{M.mercado.titulo}</h1>
	{#if !moneda}
		<p>{M.mercado.cargando}</p>
	{:else if guardada}
		{#if cargandoLista || !porComprar}
			<p>{M.mercado.cargando}</p>
		{:else}
			<ListaDelMercado
				resultado={porComprar}
				{moneda}
				{mercancias}
				{marcados}
				alMarcar={alternarMarcado}
				alcanzan={porComprar.alcanzan}
			/>
		{/if}
		<ul class="bloque">
			<li>
				<FilaDeAjuste
					titulo={M.mercado.loQueYaHay}
					valor={M.mercado.valorLoQueYaHay(Object.keys(guardada.enCasa).length)}
					icono={Caja}
					destino="/mercado/en-casa"
				/>
			</li>
		</ul>
		{#if porComprar && hayAlgoParaComprar}
			<button type="button" class="boton-secundario" onclick={compartir}
				><Compartir tamano="1.25em" />{M.mercado.botonCompartir}</button
			>
		{/if}
		{#if cambiandoTandas}
			<button type="button" class="boton-secundario" onclick={usarPendientes}
				>{M.mercado.botonPendientes}</button
			>
			<SeleccionDeTandas
				{recetas}
				bind:valores
				onCalcular={calcular}
				alFallar={() => sonido.reproducir('error')}
			/>
			<button type="button" class="boton-secundario" onclick={cancelarTandas}
				>{M.comun.botonCancelar}</button
			>
		{:else}
			<button
				bind:this={referenciaCambiarTandas}
				type="button"
				class="boton-secundario"
				onclick={abrirTandas}>{M.mercado.botonCambiarTandas}</button
			>
			{#if preguntandoOtra}
				<p bind:this={referenciaPregunta} tabindex="-1">{M.mercado.preguntaOtraLista}</p>
				<div class="fila-de-botones">
					<button type="button" class="boton-secundario" onclick={cancelarOtra}
						>{M.comun.botonCancelar}</button
					>
					<button type="button" class="boton-principal" onclick={confirmarOtra}
						>{M.mercado.botonSiEmpezar}</button
					>
				</div>
			{:else}
				<button
					bind:this={referenciaEmpezarOtra}
					type="button"
					class="boton-peligro"
					onclick={empezarOtra}>{M.mercado.botonEmpezarOtra}</button
				>
			{/if}
		{/if}
	{:else}
		<p>{M.mercado.descripcion}</p>
		<button type="button" class="boton-secundario" onclick={usarPendientes}
			>{M.mercado.botonPendientes}</button
		>
		<SeleccionDeTandas
			{recetas}
			bind:valores
			onCalcular={calcular}
			alFallar={() => sonido.reproducir('error')}
		/>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
