<script lang="ts">
	import { onMount } from 'svelte';
	import {
		aMundo,
		aPantalla,
		acercar,
		decimalesEtiqueta,
		desplazar,
		pasoCuadricula,
		type Vista
	} from './vista';
	import { teselasVisibles } from '#lib/geo/teselas';
	import type { ProveedorImagen } from '#lib/geo/imagen';
	import type { Dibujo } from '#lib/proyecto/dibujo';

	// Plano a pantalla completa con cuadrícula, arrastre y zoom (rueda o pellizco).
	// Es provisional: el spike de MLightCAD (issue #5) lo reemplaza detrás de un adaptador.
	let {
		vista = $bindable({ centroEste: 0, centroNorte: 0, escala: 4 }),
		satelital = null,
		onerrorimagen,
		dibujo = null,
		seleccion = -1,
		elegidos = [],
		recuadro = false,
		ontoque,
		onrecuadro
	}: {
		vista?: Vista;
		/** Proveedor de imagen satelital (F9); null = vista satelital apagada. */
		satelital?: ProveedorImagen | null;
		/** Se llama cuando una tesela no carga (p. ej., sin internet). */
		onerrorimagen?: () => void;
		/** Puntos y recorridos a dibujar. */
		dibujo?: Dibujo | null;
		/** Índice del recorrido resaltado (-1 = ninguno). */
		seleccion?: number;
		/** Toque o clic sin arrastrar, en coordenadas del mundo. */
		ontoque?: (este: number, norte: number) => void;
		/** Nombres de los puntos elegidos, en orden (F4). */
		elegidos?: readonly string[];
		/** Si es true, arrastrar con un dedo dibuja un recuadro en vez de mover el plano. */
		recuadro?: boolean;
		/** Recuadro terminado, en coordenadas del mundo. */
		onrecuadro?: (caja: { minE: number; maxE: number; minN: number; maxN: number }) => void;
	} = $props();

	let caja = $state<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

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

		if (dibujo) dibujarDibujo(ctx, dibujo);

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

	function dibujarDibujo(ctx: CanvasRenderingContext2D, d: Dibujo) {
		const p = (e: number, n: number) => aPantalla(vista, ancho, alto, e, n);
		const trazo = satelital ? '#ffd23f' : '#0c8075';
		const relleno = satelital ? 'rgb(255 210 63 / 0.18)' : 'rgb(12 128 117 / 0.1)';
		const resaltado = '#ff7a1a';
		ctx.lineJoin = 'round';
		d.recorridos.forEach((r, i) => {
			if (r.vertices.length < 2) return;
			const elegido = i === seleccion;
			ctx.beginPath();
			r.vertices.forEach((v, k) => {
				const q = p(v.este, v.norte);
				if (k) ctx.lineTo(q.x, q.y);
				else ctx.moveTo(q.x, q.y);
			});
			if (r.cerrado) {
				ctx.closePath();
				ctx.fillStyle = elegido ? 'rgb(255 122 26 / 0.25)' : relleno;
				ctx.fill();
			}
			ctx.setLineDash(r.cerrado ? [] : [6, 4]);
			ctx.lineWidth = elegido ? 3 : 2;
			ctx.strokeStyle = elegido ? resaltado : trazo;
			ctx.stroke();
		});
		ctx.setLineDash([]);

		// Puntos; los nombres solo cuando no se amontonan.
		const visibles = d.puntos
			.map((pt) => ({ pt, q: p(pt.este, pt.norte) }))
			.filter(({ q }) => q.x > -20 && q.x < ancho + 20 && q.y > -20 && q.y < alto + 20);
		const conNombre = visibles.length <= 250;
		ctx.font = '12px system-ui, sans-serif';
		ctx.textBaseline = 'bottom';
		for (const { pt, q } of visibles) {
			ctx.beginPath();
			ctx.arc(q.x, q.y, 3.5, 0, Math.PI * 2);
			ctx.fillStyle = satelital ? '#ffffff' : '#17302b';
			ctx.fill();
			ctx.lineWidth = 1.5;
			ctx.strokeStyle = trazo;
			ctx.stroke();
			if (conNombre) {
				ctx.lineWidth = 3;
				ctx.strokeStyle = satelital ? 'rgb(0 0 0 / 0.7)' : 'rgb(255 255 255 / 0.85)';
				ctx.strokeText(pt.nombre, q.x + 5, q.y - 3);
				ctx.fillStyle = satelital ? '#ffffff' : '#17302b';
				ctx.fillText(pt.nombre, q.x + 5, q.y - 3);
			}
		}
		ctx.textBaseline = 'alphabetic';

		// Puntos elegidos: aro naranja y, con dos o más, la línea que saldría al trazar.
		if (elegidos.length) {
			const pts = elegidos.flatMap((n) => {
				const pt = d.puntos.find((q) => q.nombre === n);
				return pt ? [p(pt.este, pt.norte)] : [];
			});
			ctx.strokeStyle = resaltado;
			if (pts.length > 1) {
				ctx.setLineDash([5, 5]);
				ctx.lineWidth = 2;
				ctx.beginPath();
				pts.forEach((q, k) => (k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
				ctx.stroke();
				ctx.setLineDash([]);
			}
			ctx.lineWidth = 2.5;
			for (const q of pts) {
				ctx.beginPath();
				ctx.arc(q.x, q.y, 8, 0, Math.PI * 2);
				ctx.stroke();
			}
		}
		if (caja) {
			ctx.setLineDash([6, 4]);
			ctx.lineWidth = 1.5;
			ctx.strokeStyle = resaltado;
			ctx.fillStyle = 'rgb(255 122 26 / 0.08)';
			const x = Math.min(caja.x0, caja.x1);
			const y = Math.min(caja.y0, caja.y1);
			ctx.fillRect(x, y, Math.abs(caja.x1 - caja.x0), Math.abs(caja.y1 - caja.y0));
			ctx.strokeRect(x, y, Math.abs(caja.x1 - caja.x0), Math.abs(caja.y1 - caja.y0));
			ctx.setLineDash([]);
		}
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
		void dibujo;
		void seleccion;
		void elegidos;
		void caja;
		dibujar();
	});

	function local(e: PointerEvent | WheelEvent) {
		const r = lienzo.getBoundingClientRect();
		return { x: e.clientX - r.left, y: e.clientY - r.top };
	}

	// Para distinguir un toque de un arrastre.
	let inicioToque: { x: number; y: number } | null = null;

	function abajoPuntero(e: PointerEvent) {
		lienzo.setPointerCapture(e.pointerId);
		const p = local(e);
		punteros.set(e.pointerId, p);
		inicioToque = punteros.size === 1 ? p : null;
		caja = recuadro && punteros.size === 1 ? { x0: p.x, y0: p.y, x1: p.x, y1: p.y } : null;
	}

	function moverPuntero(e: PointerEvent) {
		const anterior = punteros.get(e.pointerId);
		if (!anterior) return;
		const ahora = local(e);
		if (caja && punteros.size === 1) {
			caja = { ...caja, x1: ahora.x, y1: ahora.y };
		} else if (punteros.size === 1) {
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
		const p = local(e);
		if (caja && e.type === 'pointerup' && Math.hypot(p.x - caja.x0, p.y - caja.y0) >= 6) {
			const a = aMundo(vista, ancho, alto, caja.x0, caja.y0);
			const b = aMundo(vista, ancho, alto, p.x, p.y);
			onrecuadro?.({ minE: a.este, maxE: b.este, minN: a.norte, maxN: b.norte });
			caja = null;
			inicioToque = null;
		}
		if (punteros.size > 1) caja = null;
		if (
			e.type === 'pointerup' &&
			inicioToque &&
			punteros.size === 1 &&
			Math.hypot(p.x - inicioToque.x, p.y - inicioToque.y) < 6
		) {
			const m = aMundo(vista, ancho, alto, p.x, p.y);
			ontoque?.(m.este, m.norte);
		}
		if (punteros.size > 1) inicioToque = null;
		punteros.delete(e.pointerId);
		if (!punteros.size) caja = null;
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
