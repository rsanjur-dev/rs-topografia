/**
 * Lectura no destructiva de informes de Sight Survey (ASC/TXT), portada de sight.py
 * de freecad-topografia.
 *
 * Sight presenta Norte, Este, Cota (N, E, Z). Aquí Este = X y Norte = Y.
 * No infiere el sistema de coordenadas ni lee los formatos binarios XYZ/ZAK.
 * Los arcos se detectan, pero NO se sustituyen por cuerdas al crear parcelas.
 */
import { medir, type Medicion, type Punto } from '#lib/core/geometria';

export type OrdenCoordenadas = 'NE' | 'EN';

export type Recorrido = {
	nombre: string;
	puntos: Punto[];
	areaDeclaradaM2?: number;
	tieneArcos: boolean;
	lineaInicio: number;
};

export type PuntoLeido = { punto: Punto; descripcion: string; linea: number };

export type InformeSight = {
	formato: 'Sight Survey';
	puntos: PuntoLeido[];
	recorridos: Recorrido[];
	avisos: string[];
};

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_AVISOS_REDEFINIDOS = 100;
const LEJOS_M = 100_000;

const NUMERO = String.raw`[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][-+]?\d+)?`;
const AREA = new RegExp(String.raw`^\s*Area\s*=\s*(${NUMERO})\s+Sq\.\s*Meters`, 'i');
const ID_PUNTO = /^(?:~?[A-Za-z]*\d+[\w.-]*|\d+)$/;

/** Un recorrido es cerrado si tiene 4 o más apariciones y la última repite la primera. */
export function estaCerrado(r: Recorrido): boolean {
	const p = r.puntos;
	return (
		p.length >= 4 && p[0].este === p[p.length - 1].este && p[0].norte === p[p.length - 1].norte
	);
}

export function verticesDe(r: Recorrido): Punto[] {
	return estaCerrado(r) ? r.puntos.slice(0, -1) : [...r.puntos];
}

/** Medición del recorrido si es una parcela cerrada sin arcos y sin cruces; si no, null. */
export function medicionDe(r: Recorrido): Medicion | null {
	if (!estaCerrado(r) || r.tieneArcos) return null;
	try {
		return medir(verticesDe(r));
	} catch {
		return null;
	}
}

export function parcelasCerradas(informe: InformeSight) {
	return informe.recorridos.flatMap((recorrido) => {
		const medicion = medicionDe(recorrido);
		return medicion ? [{ recorrido, medicion }] : [];
	});
}

function aNumero(valor: string): number {
	// float() de Python acepta espacios alrededor, pero no texto vacío.
	const limpio = valor.trim();
	if (!limpio || !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[Ee][-+]?\d+)?$/.test(limpio)) return NaN;
	return Number(limpio);
}

function leerFila(linea: string, orden: OrdenCoordenadas) {
	const limpia = linea.trim();
	if (!limpia) return null;
	let celdas: string[];
	if (limpia.includes(',') && !limpia.includes('\t')) {
		celdas = limpia.split(',').map((c) => c.trim().replace(/^"+|"+$/g, ''));
		while (celdas.length && !celdas[celdas.length - 1]) celdas.pop();
	} else if (linea.includes('\t')) {
		celdas = linea
			.split('\t')
			.map((c) => c.trim())
			.filter(Boolean);
	} else {
		celdas = limpia.split(/\s+/);
	}
	if (celdas.length < 4 || !ID_PUNTO.test(celdas[0])) return null;

	let [primero, segundo, cota] = celdas.slice(-3).map(aNumero);
	let descripcion = celdas.slice(1, -3).join(' ');
	if ([primero, segundo, cota].some(Number.isNaN)) {
		// Algunos ASC ponen la descripción después de ID, N, E, Z.
		if (!limpia.includes(',') || celdas.length !== 5) return null;
		[primero, segundo, cota] = celdas.slice(1, 4).map(aNumero);
		if ([primero, segundo, cota].some(Number.isNaN)) return null;
		descripcion = celdas[4];
	}
	if (![primero, segundo, cota].every(Number.isFinite)) return null;
	const [este, norte] = orden === 'NE' ? [segundo, primero] : [primero, segundo];
	return { punto: { nombre: celdas[0], este, norte, cota } as Punto, descripcion };
}

/** Rechaza binarios y archivos enormes; acepta UTF-8 y Windows-1252 heredado. */
export function decodificarInforme(bytes: Uint8Array): string {
	if (bytes.length > MAX_BYTES) throw new Error('Archivo demasiado grande (máximo 10 MiB)');
	if (bytes.includes(0)) throw new Error('Archivo binario: no es un informe Sight TXT/ASC');
	try {
		return new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes);
	} catch {
		return new TextDecoder('windows-1252').decode(bytes);
	}
}

function mediana(valores: number[]) {
	const v = [...valores].sort((a, b) => a - b);
	const m = Math.floor(v.length / 2);
	return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/**
 * Lee un informe conservando cada recorrido y cada aparición de los puntos.
 * 'NE' = Norte, Este, Cota (lo habitual en Sight); 'EN' = Este, Norte, Cota.
 * Solo los recorridos cerrados explícitamente y sin arcos se pueden usar como parcelas.
 */
export function leerSight(texto: string, orden: OrdenCoordenadas = 'NE'): InformeSight {
	if (orden !== 'NE' && orden !== 'EN') throw new Error('El orden debe ser NE o EN');
	const informe: InformeSight = { formato: 'Sight Survey', puntos: [], recorridos: [], avisos: [] };
	let actual: Recorrido | null = null;
	let tramoPendiente = false;
	const conocidos = new Map<string, Punto>();
	let redefinidos = 0;

	const cerrar = () => {
		if (actual && actual.puntos.length > 1) informe.recorridos.push(actual);
		actual = null;
		tramoPendiente = false;
	};

	texto.split(/\r\n|\r|\n/).forEach((linea, indice) => {
		const numeroLinea = indice + 1;
		const valor = linea.trim();
		const minus = valor.toLowerCase();

		if (minus === 'start' || minus === 'go to') {
			cerrar();
			actual = {
				nombre: `Recorrido ${informe.recorridos.length + 1}`,
				puntos: [],
				tieneArcos: false,
				lineaInicio: numeroLinea
			};
			return;
		}
		if (
			[
				'list/plot coordinates',
				'assigned points',
				'all points, descriptions and stations cleared'
			].includes(minus) ||
			minus.startsWith('database opened:') ||
			minus.startsWith('editing coordinates') ||
			minus.startsWith('coordinates cleared from:')
		) {
			cerrar();
			return;
		}
		const area = AREA.exec(valor);
		if (area) {
			if (actual) {
				(actual as Recorrido).areaDeclaradaM2 = Number(area[1]);
				cerrar();
			}
			return;
		}
		if (['in\t', 'tr\t', 'raw:', 'ic to cntr. pt.'].some((p) => minus.startsWith(p))) {
			tramoPendiente = true;
			return;
		}
		if (minus.startsWith('arc\t') || minus.startsWith('arc ')) {
			if (actual) {
				const r = actual as Recorrido;
				r.tieneArcos = true;
				informe.avisos.push(
					`Recorrido en línea ${r.lineaInicio}: contiene arcos (cálculo pendiente)`
				);
			}
			return;
		}

		const fila = leerFila(linea, orden);
		if (!fila) return;
		const { punto, descripcion } = fila;
		informe.puntos.push({ punto, descripcion, linea: numeroLinea });
		const anterior = conocidos.get(punto.nombre);
		if (
			anterior &&
			(anterior.este !== punto.este ||
				anterior.norte !== punto.norte ||
				anterior.cota !== punto.cota)
		) {
			if (redefinidos++ < MAX_AVISOS_REDEFINIDOS) {
				informe.avisos.push(
					`Punto ${punto.nombre} redefinido en línea ${numeroLinea}; se guardan ambas apariciones`
				);
			}
		}
		conocidos.set(punto.nombre, punto);
		if (actual) {
			const r = actual as Recorrido;
			const ultimo = r.puntos[r.puntos.length - 1];
			if (!ultimo || tramoPendiente) {
				r.puntos.push(punto);
				tramoPendiente = false;
			} else if (ultimo.este !== punto.este || ultimo.norte !== punto.norte) {
				r.puntos.push(punto);
			}
		}
	});

	cerrar();
	if (!informe.puntos.length) throw new Error('No se encontraron coordenadas Sight reconocibles');
	if (!informe.recorridos.length) {
		informe.avisos.push('Solo se encontraron puntos; ningún recorrido explícito');
	}

	// Un punto a más de 100 km del centro del levantamiento suele ser un error de tecleo
	// o de orden de coordenadas.
	if (informe.puntos.length >= 3) {
		const centroE = mediana(informe.puntos.map((p) => p.punto.este));
		const centroN = mediana(informe.puntos.map((p) => p.punto.norte));
		for (const { punto, linea } of informe.puntos) {
			if (Math.hypot(punto.este - centroE, punto.norte - centroN) > LEJOS_M) {
				informe.avisos.push(
					`Punto ${punto.nombre} (línea ${linea}) está a más de 100 km del resto; revisa sus coordenadas`
				);
			}
		}
	}
	return informe;
}
