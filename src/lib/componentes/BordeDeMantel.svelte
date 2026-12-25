<script lang="ts">
	const idPatron = $props.id();
</script>

<svg class="borde-mantel" width="100%" height="14" aria-hidden="true" focusable="false">
	<defs>
		<pattern id={idPatron} width="20" height="14" patternUnits="userSpaceOnUse">
			<path d="M0 0H20V3A10 10 0 0 1 0 3Z" fill="var(--color-accent)" />
			<circle cx="10" cy="5.5" r="2" fill="var(--color-surface)" />
			<circle cx="0" cy="3.5" r="1.3" fill="var(--color-surface)" />
			<circle cx="20" cy="3.5" r="1.3" fill="var(--color-surface)" />
		</pattern>
	</defs>
	<rect width="100%" height="14" fill="url(#{idPatron})" />
</svg>

<style>
	.borde-mantel {
		position: absolute;
		inset: env(safe-area-inset-top) 0 auto;
		width: 100%;
		height: 14px;
		pointer-events: none;
	}
</style>
