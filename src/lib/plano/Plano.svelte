<script lang="ts">
	import { onMount } from 'svelte';
	import {
		aPantalla,
		acercar,
		decimalesEtiqueta,
		desplazar,
		pasoCuadricula,
		type Vista
	} from './vista';
	import { teselasVisibles } from '#lib/geo/teselas';
	import type { ProveedorImagen } from '#lib/geo/imagen';

	// Plano a pantalla completa con cuadrícula, arrastre y zoom (rueda o pellizco).
	// Es provisional: el spike de MLightCAD (issue #5) lo reemplaza detrás de un adaptador.
	let {
		vista = $bindable({ centroEste: 0, centroNorte: 0, escala: 4 }),
		satelital = null,
		onerrorimagen
	}: {
		vista?: Vista;
		/** Proveedor de imagen satelital (F9); null = vista satelital apagada. */
		satelital?: ProveedorImagen | null;
		/** Se llama cuando una tesela no carga (p. ej., sin internet). */
		onerrorimagen?: () => void;
	} = $props();

	// Teselas ya pedidas, por URL. No es estado de la vista: al cargar una se redibuja.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const imagenes = new Map<string, HTMLImageElement>();
	let cargadas = $state(0);

	function imagen(url: string) {
		let img = imagenes.get(url);
		if (!img) {
			img = new Image();
			img.decoding = 'async';
			img.onload = () => cargadas++;
			img.onerror = () => {
				imagenes.delete(url);
				onerrorimagen?.();
			};
			img.src = url;
			imagenes.set(url, img);
			// Tope de memoria: suelta las más viejas.
			if (imagenes.size > 400) imagenes.delete(imagenes.keys().next().value!);
		}
		return img;
	}

	function dibujarSatelital(
		ctx: CanvasRenderingContext2D,
		dpr: number,
		proveedor: ProveedorImagen
	) {
		for (const t of teselasVisibles(vista, ancho, alto)) {
			const img = imagen(proveedor.url(t.z, t.x, t.y));
			if (!img.complete || !img.naturalWidth) continue;
			// Transformación afín que lleva la tesela (256 px) a sus esquinas en pantalla.
			const k = dpr / 256;
			ctx.setTransform(
				(t.ne.x - t.no.x) * k,
				(t.ne.y - t.no.y) * k,
				(t.so.x - t.no.x) * k,
				(t.so.y - t.no.y) * k,
				t.no.x * dpr,
				t.no.y * dpr
			);
			// Medio píxel de más por lado para que no se vean costuras entre teselas.
			ctx.drawImage(img, -0.5, -0.5, 257, 257);
		}
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	}

	let lienzo: HTMLCanvasElement;
	let ancho = $state(0);
	let alto = $state(0);
	// Punteros activos (dedos o ratón); no es estado de la vista, no necesita reactividad.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const punteros = new Map<number, { x: number; y: number }>();

	function formato(metros: number, paso: number) {
		const decimales = decimalesEtiqueta(paso);
		return metros.toLocaleString('es-PA', {
			minimumFractionDigits: decimales,
			maximumFractionDigits: decimales
		});
	}

	function dibujar() {
		if (!lienzo || !ancho || !alto) return;
		const dpr = window.devicePixelRatio || 1;
		lienzo.width = Math.round(ancho * dpr);
		lienzo.height = Math.round(alto * dpr);
		const ctx = lienzo.getContext('2d');
		if (!ctx) return;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const estilo = getComputedStyle(lienzo);
		ctx.fillStyle = estilo.getPropertyValue('--fondo-plano').trim() || '#f4faf8';
		ctx.fillRect(0, 0, ancho, alto);
		if (satelital) dibujarSatelital(ctx, dpr, satelital);
		const lineaMayor = satelital ? 'rgb(255 255 255 / 0.45)' : '#c9dfd9';
		const lineaMenor = satelital ? 'rgb(255 255 255 / 0.18)' : '#e3efeb';
		const rotulo = satelital ? '#ffffff' : '#6b8a83';

		const paso = pasoCuadricula(vista.escala);
		const izq = vista.centroEste - ancho / 2 / vista.escala;
		const abajo = vista.centroNorte - alto / 2 / vista.escala;
		ctx.lineWidth = 1;
		ctx.font = '11px system-ui, sans-serif';

		for (let e = Math.ceil(izq / paso) * paso; e <= izq + ancho / vista.escala; e += paso) {
			const { x } = aPantalla(vista, ancho, alto, e, 0);
			const mayor = Math.abs(Math.round(e / paso) % 5) === 0;
			ctx.strokeStyle = mayor ? lineaMayor : lineaMenor;
			ctx.beginPath();
			ctx.moveTo(Math.round(x) + 0.5, 0);
			ctx.lineTo(Math.round(x) + 0.5, alto);
			ctx.stroke();
			if (mayor) {
				ctx.fillStyle = rotulo;
				ctx.fillText(formato(e, paso), x + 3, alto - 6);
			}
		}
		for (let n = Math.ceil(abajo / paso) * paso; n <= abajo + alto / vista.escala; n += paso) {
			const { y } = aPantalla(vista, ancho, alto, 0, n);
			const mayor = Math.abs(Math.round(n / paso) % 5) === 0;
			ctx.strokeStyle = mayor ? lineaMayor : lineaMenor;
			ctx.beginPath();
			ctx.moveTo(0, Math.round(y) + 0.5);
			ctx.lineTo(ancho, Math.round(y) + 0.5);
			ctx.stroke();
			if (mayor) {
				ctx.fillStyle = rotulo;
				ctx.fillText(formato(n, paso), 4, y - 3);
			}
		}

		// Flecha del Norte.
		ctx.save();
		ctx.translate(ancho - 28, 92);
		ctx.fillStyle = '#0c8075';
		ctx.beginPath();
		ctx.moveTo(0, -14);
		ctx.lineTo(7, 8);
		ctx.lineTo(0, 3);
		ctx.lineTo(-7, 8);
		ctx.closePath();
		ctx.fill();
		ctx.font = 'bold 12px system-ui, sans-serif';
		ctx.textAlign = 'center';
		ctx.fillText('N', 0, -18);
		ctx.restore();
	}

	$effect(() => {
		// Redibuja cuando cambian la vista o el tamaño.
		void vista.escala;
		void vista.centroEste;
		void vista.centroNorte;
		void ancho;
		void alto;
		void satelital;
		void cargadas;
		dibujar();
	});

	function local(e: PointerEvent | WheelEvent) {
		const r = lienzo.getBoundingClientRect();
		return { x: e.clientX - r.left, y: e.clientY - r.top };
	}

	function abajoPuntero(e: PointerEvent) {
		lienzo.setPointerCapture(e.pointerId);
		punteros.set(e.pointerId, local(e));
	}

	function moverPuntero(e: PointerEvent) {
		const anterior = punteros.get(e.pointerId);
		if (!anterior) return;
		const ahora = local(e);
		if (punteros.size === 1) {
			vista = desplazar(vista, ahora.x - anterior.x, ahora.y - anterior.y);
		} else if (punteros.size === 2) {
			const otro = [...punteros].find(([id]) => id !== e.pointerId)![1];
			const dAntes = Math.hypot(anterior.x - otro.x, anterior.y - otro.y);
			const dAhora = Math.hypot(ahora.x - otro.x, ahora.y - otro.y);
			const medio = { x: (ahora.x + otro.x) / 2, y: (ahora.y + otro.y) / 2 };
			if (dAntes > 0) vista = acercar(vista, ancho, alto, medio.x, medio.y, dAhora / dAntes);
			vista = desplazar(vista, (ahora.x - anterior.x) / 2, (ahora.y - anterior.y) / 2);
		}
		punteros.set(e.pointerId, ahora);
	}

	function arribaPuntero(e: PointerEvent) {
		punteros.delete(e.pointerId);
	}

	function rueda(e: WheelEvent) {
		e.preventDefault();
		const p = local(e);
		vista = acercar(vista, ancho, alto, p.x, p.y, Math.exp(-e.deltaY * 0.0015));
	}

	onMount(() => {
		lienzo.addEventListener('wheel', rueda, { passive: false });
		return () => lienzo.removeEventListener('wheel', rueda);
	});
</script>

<div class="plano" bind:clientWidth={ancho} bind:clientHeight={alto}>
	<canvas
		bind:this={lienzo}
		aria-label="Plano"
		onpointerdown={abajoPuntero}
		onpointermove={moverPuntero}
		onpointerup={arribaPuntero}
		onpointercancel={arribaPuntero}
	></canvas>
	{#if satelital}
		<p class="atribucion">{satelital.atribucion}</p>
	{/if}
</div>

<style>
	.plano {
		position: fixed;
		inset: 0;
		overflow: hidden;
	}

	canvas {
		display: block;
		width: 100%;
		height: 100%;
		touch-action: none;
		cursor: grab;
	}

	/* Encima de la barra de herramientas para que siempre se lea, como pide Esri. */
	.atribucion {
		position: absolute;
		right: 0;
		bottom: calc(env(safe-area-inset-bottom) + 76px);
		margin: 0;
		padding: 1px 6px;
		max-width: 100%;
		background: rgb(255 255 255 / 0.75);
		color: #333;
		font-size: 10px;
		line-height: 1.4;
		pointer-events: none;
	}

	canvas:active {
		cursor: grabbing;
	}
</style>
