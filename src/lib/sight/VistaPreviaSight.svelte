<script lang="ts">
	import { leerSight, parcelasCerradas, type OrdenCoordenadas } from './sight';
	import type { InformeSight } from './sight';
	import { dibujoDesdeInforme } from '#lib/proyecto/dibujo';

	// Vista previa de un informe de Sight antes de abrirlo: orden de coordenadas, conteos,
	// avisos y los primeros puntos, para revisar que el orden sea el correcto.
	let {
		nombreArchivo,
		texto,
		onabrir,
		oncancelar
	}: {
		nombreArchivo: string;
		texto: string;
		onabrir: (informe: InformeSight) => void;
		oncancelar: () => void;
	} = $props();

	let orden = $state<OrdenCoordenadas>('NE');
	let dialogo: HTMLDialogElement;

	const lectura = $derived.by(() => {
		try {
			return { informe: leerSight(texto, orden), error: '' };
		} catch (e) {
			return { informe: null, error: e instanceof Error ? e.message : String(e) };
		}
	});
	const parcelas = $derived(lectura.informe ? parcelasCerradas(lectura.informe).length : 0);
	// Sight repite el primer punto al cerrar cada parcela: se cuentan y muestran una sola vez.
	const puntos = $derived(lectura.informe ? dibujoDesdeInforme(lectura.informe).puntos : []);
	const metros = (n: number) =>
		n.toLocaleString('es-PA', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

	$effect(() => {
		dialogo.showModal();
	});
</script>

<dialog
	bind:this={dialogo}
	class="dialogo"
	aria-labelledby="titulo-previa"
	oncancel={(e) => {
		e.preventDefault();
		oncancelar();
	}}
>
	<h2 id="titulo-previa">Abrir {nombreArchivo}</h2>

	<fieldset class="orden">
		<legend>Orden de las coordenadas</legend>
		<label><input type="radio" bind:group={orden} value="NE" /> Norte, Este (Sight)</label>
		<label><input type="radio" bind:group={orden} value="EN" /> Este, Norte</label>
	</fieldset>

	{#if lectura.informe}
		{@const informe = lectura.informe}
		<p class="conteo">
			{puntos.length} puntos · {informe.recorridos.length} recorridos · {parcelas} parcelas
		</p>
		<div class="tabla">
			<table>
				<thead><tr><th>Punto</th><th>Este</th><th>Norte</th></tr></thead>
				<tbody>
					{#each puntos.slice(0, 5) as punto, i (i)}
						<tr>
							<td>{punto.nombre}</td>
							<td>{metros(punto.este)}</td>
							<td>{metros(punto.norte)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if informe.avisos.length}
			<ul class="avisos">
				{#each informe.avisos.slice(0, 4) as aviso, i (i)}
					<li>{aviso}</li>
				{/each}
				{#if informe.avisos.length > 4}
					<li>Y {informe.avisos.length - 4} avisos más.</li>
				{/if}
			</ul>
		{/if}
	{:else}
		<p class="error" role="alert">{lectura.error}</p>
	{/if}

	<div class="acciones">
		<button type="button" class="secundario" onclick={oncancelar}>Cancelar</button>
		<button
			type="button"
			class="principal"
			disabled={!lectura.informe}
			onclick={() => lectura.informe && onabrir(lectura.informe)}
		>
			Abrir
		</button>
	</div>
</dialog>

<style>
	.dialogo {
		width: min(460px, calc(100vw - 24px));
		max-height: calc(100dvh - 24px);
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
		overflow-wrap: anywhere;
	}

	.orden {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		border: 1px solid var(--borde);
		border-radius: 12px;
		padding: 6px 12px 10px;
	}

	.orden label {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 36px;
	}

	.conteo {
		font-weight: 600;
	}

	.tabla {
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}

	th,
	td {
		padding: 4px 6px;
		border-bottom: 1px solid var(--borde);
		text-align: right;
		white-space: nowrap;
	}

	th:first-child,
	td:first-child {
		text-align: left;
	}

	.avisos {
		margin: 12px 0 0;
		padding: 10px 12px 10px 28px;
		border-radius: 10px;
		background: #fff6e0;
		font-size: 14px;
	}

	.error {
		padding: 10px 12px;
		border-radius: 10px;
		background: #fde8e8;
	}

	.acciones {
		display: flex;
		gap: 8px;
		margin-top: 16px;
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

	.principal:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.secundario {
		border: 1px solid var(--borde);
		background: white;
		color: var(--tinta);
	}
</style>
