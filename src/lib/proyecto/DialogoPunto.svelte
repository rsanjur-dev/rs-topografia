<script lang="ts">
	import type { Punto } from '#lib/core/geometria';

	// Agregar un punto escribiendo sus coordenadas (F3). Devuelve el error a mostrar, o null.
	let {
		nombre,
		este,
		norte,
		onagregar,
		oncancelar
	}: {
		nombre: string;
		este: number;
		norte: number;
		onagregar: (punto: Punto) => string | null;
		oncancelar: () => void;
	} = $props();

	// Valores iniciales para editar: copiarlos al montar es lo que se quiere.
	// svelte-ignore state_referenced_locally
	let campos = $state({
		nombre,
		este: String(este),
		norte: String(norte),
		cota: '',
		descripcion: ''
	});
	let error = $state('');
	let dialogo: HTMLDialogElement;

	$effect(() => {
		dialogo.showModal();
	});

	// Acepta coma o punto decimal, como se escribe en Panamá en el celular.
	const numero = (texto: string) => (texto.trim() ? Number(texto.trim().replace(',', '.')) : NaN);

	function agregar(e: SubmitEvent) {
		e.preventDefault();
		const punto: Punto = {
			nombre: campos.nombre,
			este: numero(campos.este),
			norte: numero(campos.norte)
		};
		if (campos.cota.trim()) punto.cota = numero(campos.cota);
		if (campos.descripcion.trim()) punto.descripcion = campos.descripcion;
		error = onagregar(punto) ?? '';
	}
</script>

<dialog
	bind:this={dialogo}
	class="dialogo"
	aria-labelledby="titulo-punto"
	oncancel={(e) => {
		e.preventDefault();
		oncancelar();
	}}
>
	<h2 id="titulo-punto">Agregar punto</h2>
	<form onsubmit={agregar}>
		<label>Nombre <input bind:value={campos.nombre} required autocomplete="off" /></label>
		<label>
			Este (m)
			<input bind:value={campos.este} inputmode="decimal" required autocomplete="off" />
		</label>
		<label>
			Norte (m)
			<input bind:value={campos.norte} inputmode="decimal" required autocomplete="off" />
		</label>
		<label>
			Cota (m, opcional)
			<input bind:value={campos.cota} inputmode="decimal" autocomplete="off" />
		</label>
		<label class="ancho">
			Descripción (opcional)
			<input bind:value={campos.descripcion} maxlength="80" autocomplete="off" />
		</label>
		{#if error}<p class="error" role="alert">{error}</p>{/if}
		<div class="acciones">
			<button type="button" class="secundario" onclick={oncancelar}>Cancelar</button>
			<button type="submit" class="principal">Agregar</button>
		</div>
	</form>
</dialog>

<style>
	.dialogo {
		width: min(380px, calc(100vw - 24px));
		border: 0;
		border-radius: 16px;
		padding: 18px;
		box-shadow: var(--sombra);
		color: var(--tinta);
	}

	.dialogo::backdrop {
		background: rgb(23 48 43 / 0.35);
	}

	h2 {
		margin: 0 0 12px;
		font-size: 18px;
	}

	form {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 14px;
		color: var(--tinta-suave);
	}

	.ancho {
		grid-column: 1 / -1;
	}

	input {
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		min-height: 44px;
		padding: 0 10px;
		border: 1px solid var(--borde);
		border-radius: 10px;
		font: inherit;
		font-size: 16px;
		color: var(--tinta);
		font-variant-numeric: tabular-nums;
	}

	.error,
	.acciones {
		grid-column: span 2;
	}

	.error {
		margin: 0;
		padding: 8px 12px;
		border-radius: 10px;
		background: #fde8e8;
		color: var(--tinta);
	}

	.acciones {
		display: flex;
		gap: 8px;
		margin-top: 6px;
	}

	.acciones button {
		flex: 1;
		min-height: 44px;
		border-radius: 12px;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.principal {
		border: 0;
		background: var(--marca);
		color: white;
	}

	.secundario {
		border: 1px solid var(--borde);
		background: white;
		color: var(--tinta);
	}
</style>
