<script lang="ts">
	import type { ResumenParcela } from '#lib/proyecto/dibujo';
	import BotonIcono from '#lib/ui/BotonIcono.svelte';
	import Icono from '#lib/ui/Icono.svelte';

	// Medir (F5): área, perímetro, comparación con el informe y cuadro de rumbos de una parcela.
	let { resumen, oncerrar }: { resumen: ResumenParcela; oncerrar: () => void } = $props();

	const num = (n: number, d: number) =>
		n.toLocaleString('es-PA', { minimumFractionDigits: d, maximumFractionDigits: d });
</script>

<section class="panel" aria-label="Medir {resumen.nombre}">
	<header>
		<strong>{resumen.nombre}</strong>
		<BotonIcono etiqueta="Cerrar medición" onclick={oncerrar}><Icono nombre="cerrar" /></BotonIcono>
	</header>

	<dl>
		<div>
			<dt>Área</dt>
			<dd>{num(resumen.areaM2, 2)} m²</dd>
		</div>
		<div>
			<dt>Hectáreas</dt>
			<dd>{num(resumen.areaHa, 4)} ha</dd>
		</div>
		<div class="ancho">
			<dt>ANATI</dt>
			<dd>{resumen.anati}</dd>
		</div>
		<div>
			<dt>Perímetro</dt>
			<dd>{num(resumen.perimetroM, 2)} m</dd>
		</div>
		{#if resumen.areaDeclaradaM2 !== undefined && resumen.diferenciaM2 !== undefined}
			<div>
				<dt>Área del informe</dt>
				<dd>
					{num(resumen.areaDeclaradaM2, 2)} m²
					<small class:distinta={Math.abs(resumen.diferenciaM2) >= 0.01}>
						{Math.abs(resumen.diferenciaM2) < 0.01
							? 'coincide'
							: `diferencia ${num(resumen.diferenciaM2, 2)} m²`}
					</small>
				</dd>
			</div>
		{/if}
	</dl>

	<details>
		<summary>Cuadro de rumbos ({resumen.lados.length} lados)</summary>
		<div class="tabla">
			<table>
				<thead><tr><th>Lado</th><th>Rumbo</th><th>Distancia</th></tr></thead>
				<tbody>
					{#each resumen.lados as lado, i (i)}
						<tr>
							<td>{lado.inicio}–{lado.fin}</td>
							<td>{lado.rumbo}</td>
							<td>{num(lado.horizontalM, 3)} m</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
</section>

<style>
	.panel {
		position: fixed;
		left: 50%;
		bottom: calc(env(safe-area-inset-bottom) + 84px);
		transform: translateX(-50%);
		width: min(420px, calc(100vw - 16px));
		max-height: 55dvh;
		overflow-y: auto;
		padding: 8px 12px 12px;
		border: 1px solid var(--borde);
		border-radius: 16px;
		background: var(--panel);
		box-shadow: var(--sombra);
		backdrop-filter: blur(8px);
		color: var(--tinta);
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	dl {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px 12px;
		margin: 4px 0 8px;
	}

	dl div.ancho {
		grid-column: span 2;
	}

	dt {
		color: var(--tinta-suave);
		font-size: 13px;
	}

	dd {
		margin: 0;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	dd small {
		display: block;
		font-weight: 400;
		color: var(--tinta-suave);
	}

	dd small.distinta {
		color: #a35a00;
	}

	summary {
		min-height: 36px;
		display: flex;
		align-items: center;
		cursor: pointer;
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
		text-align: left;
		white-space: nowrap;
	}

	td:last-child,
	th:last-child {
		text-align: right;
	}
</style>
