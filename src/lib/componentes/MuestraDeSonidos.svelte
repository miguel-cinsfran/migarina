<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
</script>

<section aria-labelledby="muestra-de-sonidos">
	<h2 id="muestra-de-sonidos">{M.ajustes.escucharSonidos}</h2>
	<ul role="list">
		{#each M.ajustes.nombresDeSonidos as { evento, nombre } (evento)}
			<li>
				<button type="button" class="boton-secundario" onclick={() => sonido.muestra(evento)}>
					{nombre}
				</button>
			</li>
		{/each}
	</ul>
</section>

<style>
	section {
		display: grid;
		gap: 1rem;
	}

	h2 {
		margin: 0;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		min-width: 0;
	}

	button {
		width: 100%;
	}
</style>
