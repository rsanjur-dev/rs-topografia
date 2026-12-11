<script lang="ts">
	import type { Dibujo } from '#lib/proyecto/dibujo';
	import { HOJAS, planoSvg, type Hoja } from './hoja';

	// Plano (F8): vista previa de la hoja, imprimir o guardar en PDF, o descargar en SVG.
	let {
		dibujo,
		nombre,
		parcela,
		crs,
		oncerrar
	}: {
		dibujo: Dibujo;
		nombre: string;
		parcela?: number;
		crs?: string;
		oncerrar: () => void;
	} = $props();

	// Propuesta: Carta por defecto, que es la hoja usual en Panamá.
	let hoja = $state<Hoja>('carta');
	let dialogo: HTMLDialogElement;
	// Propuesta: fecha larga, para que no se confunda día y mes.
	const fecha = new Date().toLocaleDateString('es-PA', { dateStyle: 'long' });

	const resultado = $derived.by(() => {
		try {
			return { ...planoSvg(dibujo, { hoja, nombre, fecha, parcela, crs }), error: '' };
		} catch (e) {
			return { svg: '', escala: 0, error: e instanceof Error ? e.message : String(e) };
		}
	});
	const vistaPrevia = $derived(
		resultado.svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(resultado.svg)}` : ''
	);

	$effect(() => {
		dialogo.showModal();
	});

	/** Imprime solo la hoja; el sistema ofrece «Guardar como PDF». */
	function imprimir() {
		const h = HOJAS[hoja];
		const estilo = document.createElement('style');
		estilo.textContent = `@page { size: ${h.altoMm}mm ${h.anchoMm}mm; margin: 0 }
@media print { body > *:not(#hoja-impresion) { display: none !important } #hoja-impresion { display: block !important } }`;
		const contenedor = document.createElement('div');
		contenedor.id = 'hoja-impresion';
		contenedor.style.display = 'none';
		contenedor.innerHTML = resultado.svg;
		document.head.appendChild(estilo);
		document.body.appendChild(contenedor);
		const limpiar = () => {
			estilo.remove();
			contenedor.remove();
			removeEventListener('afterprint', limpiar);
		};
		addEventListener('afterprint', limpiar);
		print();
	}

	function descargarSvg() {
		const url = URL.createObjectURL(new Blob([resultado.svg], { type: 'image/svg+xml' }));
		const a = document.createElement('a');
		a.href = url;
		a.download = `${nombre} - plano.svg`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}
</script>

<dialog bind:this={dialogo} class="dialogo" aria-labelledby="titulo-plano" oncancel={oncerrar}>
	<h2 id="titulo-plano">Plano</h2>
	<div class="hojas" role="radiogroup" aria-label="Hoja">
		{#each Object.entries(HOJAS) as [id, h] (id)}
			<label class:activa={hoja === id}>
				<input type="radio" name="hoja" value={id} bind:group={hoja} />
				{h.nombre}
			</label>
		{/each}
	</div>

	{#if resultado.error}
		<p class="error" role="alert">{resultado.error}</p>
	{:else}
		<img
			class="previa"
			src={vistaPrevia}
			alt="Vista previa del plano a escala 1:{resultado.escala}"
		/>
		<p class="nota">Escala 1:{resultado.escala}</p>
	{/if}

	<div class="acciones">
		<button type="button" class="secundario" onclick={oncerrar}>Cerrar</button>
		<button type="button" class="secundario" disabled={!resultado.svg} onclick={descargarSvg}>
			SVG
		</button>
		<button type="button" class="principal" disabled={!resultado.svg} onclick={imprimir}>
			Imprimir o PDF
		</button>
	</div>
</dialog>

<style>
	.dialogo {
		width: min(560px, calc(100vw - 24px));
		box-sizing: border-box;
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

	.hojas {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 6px;
	}

	.hojas label {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 40px;
		border: 1px solid var(--borde);
		border-radius: 10px;
		font-size: 14px;
		cursor: pointer;
	}

	.hojas label.activa {
		border-color: var(--marca);
		background: rgb(12 128 117 / 0.1);
		font-weight: 600;
	}

	.hojas input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.previa {
		display: block;
		width: 100%;
		margin-top: 12px;
		border: 1px solid var(--borde);
		border-radius: 8px;
		background: white;
	}

	.nota {
		margin: 6px 0 0;
		font-size: 13px;
		color: var(--tinta-suave);
	}

	.error {
		margin: 12px 0 0;
		padding: 8px 12px;
		border-radius: 10px;
		background: #fde8e8;
	}

	.acciones {
		display: flex;
		gap: 8px;
		margin-top: 14px;
	}

	.acciones button {
		flex: 1;
		min-height: 44px;
		border-radius: 12px;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.acciones button:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.principal {
		flex: 1.6;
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
