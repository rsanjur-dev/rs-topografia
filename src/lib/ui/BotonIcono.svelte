<script lang="ts">
	import type { Snippet } from 'svelte';

	// Botón de solo icono: el nombre va en aria-label y en un tooltip que aparece
	// al pasar el cursor o al mantener presionado (en el celular no hay hover).
	let {
		etiqueta,
		activo = false,
		deshabilitado = false,
		onclick,
		children
	}: {
		etiqueta: string;
		activo?: boolean;
		deshabilitado?: boolean;
		onclick?: () => void;
		children: Snippet;
	} = $props();

	let visible = $state(false);
	let temporizador: ReturnType<typeof setTimeout> | undefined;
	let largo = false;

	function presionar(evento: PointerEvent) {
		if (evento.pointerType === 'mouse') return;
		largo = false;
		temporizador = setTimeout(() => {
			largo = true;
			visible = true;
		}, 450);
	}

	function soltar() {
		clearTimeout(temporizador);
		if (largo) setTimeout(() => (visible = false), 1200);
	}

	function pulsar(evento: MouseEvent) {
		// Un toque largo solo muestra el nombre; no ejecuta la acción.
		if (largo) {
			evento.preventDefault();
			largo = false;
			return;
		}
		if (!deshabilitado) onclick?.();
	}
</script>

<span class="envoltura">
	<button
		type="button"
		class="boton"
		class:activo
		aria-label={etiqueta}
		aria-pressed={activo || undefined}
		aria-disabled={deshabilitado || undefined}
		onpointerdown={presionar}
		onpointerup={soltar}
		onpointercancel={soltar}
		onpointerleave={soltar}
		onmouseenter={() => (visible = true)}
		onmouseleave={() => (visible = false)}
		onfocus={() => (visible = true)}
		onblur={() => (visible = false)}
		oncontextmenu={(e) => e.preventDefault()}
		onclick={pulsar}
	>
		{@render children()}
	</button>
	{#if visible}
		<span class="tooltip" role="tooltip">{etiqueta}</span>
	{/if}
</span>

<style>
	.envoltura {
		position: relative;
		display: inline-flex;
	}

	.boton {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 0;
		border: 1px solid transparent;
		border-radius: 12px;
		background: transparent;
		color: var(--tinta);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-touch-callout: none;
		user-select: none;
	}

	.boton:hover {
		background: var(--suave);
	}

	.boton:focus-visible {
		outline: 2px solid var(--marca);
		outline-offset: 2px;
	}

	.boton.activo {
		background: var(--marca-suave);
		border-color: var(--marca);
	}

	.boton[aria-disabled='true'] {
		opacity: 0.4;
		cursor: default;
	}

	.boton :global(img) {
		width: 26px;
		height: 26px;
		pointer-events: none;
	}

	.tooltip {
		position: absolute;
		left: 50%;
		bottom: calc(100% + 8px);
		transform: translateX(-50%);
		padding: 4px 8px;
		border-radius: 6px;
		background: var(--tinta);
		color: white;
		font-size: 13px;
		white-space: nowrap;
		pointer-events: none;
		z-index: 10;
	}

	:global(.arriba) .tooltip {
		bottom: auto;
		top: calc(100% + 8px);
	}
</style>
