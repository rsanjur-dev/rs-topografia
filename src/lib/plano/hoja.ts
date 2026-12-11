// Plano para imprimir (F8): una hoja en SVG, en milímetros, con el dibujo a escala,
// el área, el cuadro de rumbos y distancias y un cajetín básico.

import { areaAnati, ladosParcela } from '#lib/core/geometria';
import { cajaDibujo, type Dibujo, type RecorridoDibujo } from '#lib/proyecto/dibujo';

export const HOJAS = {
	carta: { nombre: 'Carta', anchoMm: 215.9, altoMm: 279.4 },
	a4: { nombre: 'A4', anchoMm: 210, altoMm: 297 },
	tabloide: { nombre: 'Tabloide', anchoMm: 279.4, altoMm: 431.8 },
	a3: { nombre: 'A3', anchoMm: 297, altoMm: 420 }
} as const;
export type Hoja = keyof typeof HOJAS;

// Escalas usuales en planos de topografía.
const ESCALAS = [
	50, 100, 200, 250, 300, 400, 500, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500,
	10000, 12500, 15000, 20000, 25000, 50000, 100000
];

/** Denominador de la escala usual más grande en la que el dibujo cabe en el área (mm). */
export function elegirEscala(anchoM: number, altoM: number, anchoMm: number, altoMm: number) {
	const minima = Math.max((anchoM * 1000) / anchoMm, (altoM * 1000) / altoMm);
	return ESCALAS.find((e) => e >= minima) ?? Math.ceil(minima / 1000) * 1000;
}

const MARGEN = 10;
const COLUMNA = 82; // ancho de la columna con área, cuadro y cajetín
const num = (n: number, d: number) =>
	n.toLocaleString('es-PA', { minimumFractionDigits: d, maximumFractionDigits: d });
const xml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const r2 = (n: number) => Math.round(n * 100) / 100;

export type OpcionesPlano = {
	hoja: Hoja;
	nombre: string;
	fecha: string;
	/** Parcela del cuadro de rumbos; si no se da, la primera parcela medida. */
	parcela?: number;
	/** Texto del sistema de coordenadas, si se conoce. */
	crs?: string;
};

/**
 * (propuesta) La hoja va apaisada, con el dibujo a la izquierda y una columna a la derecha
 * con el área, el cuadro de rumbos y el cajetín. Todo se dibuja; solo la parcela elegida
 * lleva cuadro y área.
 */
export function planoSvg(d: Dibujo, o: OpcionesPlano): { svg: string; escala: number } {
	const caja = cajaDibujo(d);
	if (!caja) throw new Error('El plano no tiene puntos');
	const hoja = HOJAS[o.hoja];
	const ancho = hoja.altoMm; // apaisada
	const alto = hoja.anchoMm;

	const zona = {
		x: MARGEN + 4,
		y: MARGEN + 4,
		ancho: ancho - 2 * MARGEN - COLUMNA - 8,
		alto: alto - 2 * MARGEN - 8
	};
	const anchoM = Math.max(caja.maxE - caja.minE, 1);
	const altoM = Math.max(caja.maxN - caja.minN, 1);
	const escala = elegirEscala(anchoM, altoM, zona.ancho * 0.9, zona.alto * 0.85);
	const mmPorM = 1000 / escala;
	const ce = (caja.minE + caja.maxE) / 2;
	const cn = (caja.minN + caja.maxN) / 2;
	const x = (e: number) => r2(zona.x + zona.ancho / 2 + (e - ce) * mmPorM);
	const y = (n: number) => r2(zona.y + zona.alto / 2 - (n - cn) * mmPorM);

	const partes: string[] = [];
	const t = (px: number, py: number, texto: string, tam = 2.6, extra = '') =>
		partes.push(
			`<text x="${r2(px)}" y="${r2(py)}" font-size="${tam}"${extra}>${xml(texto)}</text>`
		);

	// Marco y columna.
	partes.push(
		`<rect x="${MARGEN}" y="${MARGEN}" width="${r2(ancho - 2 * MARGEN)}" height="${r2(alto - 2 * MARGEN)}" fill="none" stroke="#000" stroke-width="0.5"/>`,
		`<line x1="${r2(ancho - MARGEN - COLUMNA)}" y1="${MARGEN}" x2="${r2(ancho - MARGEN - COLUMNA)}" y2="${r2(alto - MARGEN)}" stroke="#000" stroke-width="0.35"/>`
	);

	// Recorridos.
	const medidas = d.recorridos.map((r, i) => ({ r, i })).filter(({ r }) => r.medicion);
	const elegida =
		o.parcela !== undefined && d.recorridos[o.parcela]?.medicion
			? o.parcela
			: (medidas[0]?.i ?? -1);
	d.recorridos.forEach((r, i) => {
		if (r.vertices.length < 2) return;
		const pts = r.vertices.map((v) => `${x(v.este)},${y(v.norte)}`).join(' ');
		const ancho = i === elegida ? 0.5 : 0.3;
		partes.push(
			r.cerrado
				? `<polygon points="${pts}" fill="${i === elegida ? '#0c807522' : 'none'}" stroke="#000" stroke-width="${ancho}"/>`
				: `<polyline points="${pts}" fill="none" stroke="#000" stroke-width="${ancho}" stroke-dasharray="1.5 1"/>`
		);
	});

	// Puntos con nombre (si no son demasiados).
	const conNombre = d.puntos.length <= 250;
	for (const pt of d.puntos) {
		partes.push(`<circle cx="${x(pt.este)}" cy="${y(pt.norte)}" r="0.6" fill="#000"/>`);
		if (conNombre) t(x(pt.este) + 1, y(pt.norte) - 1, pt.nombre, 2.2);
	}

	// Norte.
	const nx = zona.x + 6;
	const ny = zona.y + 10;
	partes.push(
		`<path d="M${nx} ${ny - 7} L${nx + 3} ${ny + 2} L${nx} ${ny} L${nx - 3} ${ny + 2} Z" fill="#000"/>`
	);
	t(nx, ny - 8.5, 'N', 3.2, ' text-anchor="middle" font-weight="bold"');

	// Columna derecha.
	const cx = ancho - MARGEN - COLUMNA + 4;
	let cy = MARGEN + 8;
	const parcela: RecorridoDibujo | undefined = d.recorridos[elegida];
	if (parcela?.medicion) {
		const m = parcela.medicion;
		t(cx, cy, parcela.nombre, 3.4, ' font-weight="bold"');
		cy += 6;
		t(cx, cy, `Área: ${num(m.areaM2, 2)} m² (${num(m.areaHa, 4)} ha)`, 2.6);
		cy += 4.5;
		t(cx, cy, `ANATI: ${areaAnati(m.areaM2)}`, 2.6);
		cy += 4.5;
		t(cx, cy, `Perímetro: ${num(m.perimetroM, 2)} m`, 2.6);
		cy += 8;

		t(cx, cy, 'Cuadro de rumbos y distancias', 2.8, ' font-weight="bold"');
		cy += 5;
		const cols = [cx, cx + 14, cx + 52];
		t(cols[0], cy, 'Lado', 2.4, ' font-weight="bold"');
		t(cols[1], cy, 'Rumbo', 2.4, ' font-weight="bold"');
		t(cols[2], cy, 'Distancia (m)', 2.4, ' font-weight="bold"');
		cy += 1.5;
		partes.push(
			`<line x1="${cx}" y1="${r2(cy)}" x2="${r2(cx + COLUMNA - 8)}" y2="${r2(cy)}" stroke="#000" stroke-width="0.2"/>`
		);
		cy += 3.8;
		const lados = ladosParcela(parcela.vertices);
		// (propuesta) Si no caben todos, se dice cuántos faltan.
		const limite = MARGEN + 8 + (alto - 2 * MARGEN - 58);
		for (const [k, l] of lados.entries()) {
			if (cy > limite) {
				t(cx, cy, `… y ${lados.length - k} lados más`, 2.4);
				break;
			}
			t(cols[0], cy, `${l.inicio}-${l.fin}`, 2.4);
			t(cols[1], cy, l.rumbo, 2.4);
			t(cols[2], cy, num(l.horizontalM, 2), 2.4);
			cy += 3.8;
		}
	} else {
		t(cx, cy, 'Sin parcela', 3.4, ' font-weight="bold"');
		cy += 5;
		t(cx, cy, 'Traza un polígono para ver su área.', 2.4);
	}

	// Cajetín.
	const cajY = alto - MARGEN - 44;
	partes.push(
		`<line x1="${r2(ancho - MARGEN - COLUMNA)}" y1="${r2(cajY)}" x2="${r2(ancho - MARGEN)}" y2="${r2(cajY)}" stroke="#000" stroke-width="0.35"/>`
	);
	let ky = cajY + 7;
	t(cx, ky, o.nombre, 3.6, ' font-weight="bold"');
	ky += 6;
	t(cx, ky, `Escala 1:${escala}    Hoja ${hoja.nombre}`, 2.6);
	ky += 4.5;
	t(cx, ky, `Fecha: ${o.fecha}`, 2.6);
	ky += 4.5;
	t(cx, ky, `Coordenadas en metros${o.crs ? ` · ${o.crs}` : ''}`, 2.4);
	ky += 4.5;
	const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
	t(
		cx,
		ky,
		`${cuenta(d.puntos.length, 'punto', 'puntos')} · ${cuenta(d.recorridos.length, 'recorrido', 'recorridos')}`,
		2.4
	);
	ky += 7;
	t(cx, ky, 'Hecho con RS Topografía', 2.2, ' fill="#555"');

	const svg =
		`<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}mm" height="${alto}mm" viewBox="0 0 ${ancho} ${alto}" font-family="Helvetica, Arial, sans-serif">` +
		`<rect width="${ancho}" height="${alto}" fill="#fff"/>` +
		partes.join('') +
		'</svg>';
	return { svg, escala };
}
