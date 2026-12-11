/**
 * Cálculos topográficos planos en metros (Este = X, Norte = Y), portados de
 * freecad-topografia (geometry.py y survey_math.py).
 *
 * Áreas y distancias son HORIZONTALES. No son azimuts geodésicos ni llevan
 * correcciones de curvatura o declinación.
 */

export type Punto = {
	nombre: string;
	este: number;
	norte: number;
	cota?: number;
	/** Descripción opcional, p. ej. «poste» o «esquina de cerca» (F3). */
	descripcion?: string;
};

export type Medicion = {
	areaM2: number;
	areaHa: number;
	perimetroM: number;
	ladosM: number[];
};

export type FormatoRumbo = 'gms' | 'decimal';

const EPS = 1e-9;

function orientacion(a: Punto, b: Punto, c: Punto) {
	return (b.este - a.este) * (c.norte - a.norte) - (b.norte - a.norte) * (c.este - a.este);
}

function enSegmento(a: Punto, b: Punto, p: Punto) {
	return (
		Math.min(a.este, b.este) - EPS <= p.este &&
		p.este <= Math.max(a.este, b.este) + EPS &&
		Math.min(a.norte, b.norte) - EPS <= p.norte &&
		p.norte <= Math.max(a.norte, b.norte) + EPS
	);
}

function seCruzan(a: Punto, b: Punto, c: Punto, d: Punto) {
	const abc = orientacion(a, b, c);
	const abd = orientacion(a, b, d);
	const cda = orientacion(c, d, a);
	const cdb = orientacion(c, d, b);
	// Un cruce propio depende del signo, no de la magnitud: así no cambia con la escala.
	if (
		((abc > 0 && abd < 0) || (abc < 0 && abd > 0)) &&
		((cda > 0 && cdb < 0) || (cda < 0 && cdb > 0))
	) {
		return true;
	}
	return (
		(Math.abs(abc) <= EPS && enSegmento(a, b, c)) ||
		(Math.abs(abd) <= EPS && enSegmento(a, b, d)) ||
		(Math.abs(cda) <= EPS && enSegmento(c, d, a)) ||
		(Math.abs(cdb) <= EPS && enSegmento(c, d, b))
	);
}

/** Área (m² y ha), perímetro y lados de una parcela. Lanza un error si no es un polígono simple. */
export function medir(puntos: readonly Punto[]): Medicion {
	if (puntos.length < 3) throw new Error('Se necesitan al menos tres puntos diferentes');
	const claves = new Set(puntos.map((p) => `${p.este},${p.norte}`));
	if (claves.size !== puntos.length) throw new Error('Hay coordenadas duplicadas');
	const n = puntos.length;
	for (let i = 0; i < n; i++) {
		const a = puntos[i];
		const b = puntos[(i + 1) % n];
		for (let j = i + 1; j < n; j++) {
			if (j === i + 1 || (i === 0 && j === n - 1)) continue;
			if (seCruzan(a, b, puntos[j], puntos[(j + 1) % n])) {
				throw new Error('La parcela tiene lados que se cruzan');
			}
		}
	}
	// Restar el primer punto evita perder precisión con coordenadas grandes.
	const e0 = puntos[0].este;
	const n0 = puntos[0].norte;
	let doble = 0;
	for (let i = 0; i < n; i++) {
		const p = puntos[i];
		const q = puntos[(i + 1) % n];
		doble += (p.este - e0) * (q.norte - n0) - (q.este - e0) * (p.norte - n0);
	}
	const area = Math.abs(doble) / 2;
	if (area <= 1e-12) throw new Error('La parcela tiene área nula');
	const lados = puntos.map((p, i) => {
		const q = puntos[(i + 1) % n];
		return Math.hypot(q.este - p.este, q.norte - p.norte);
	});
	return {
		areaM2: area,
		areaHa: area / 10000,
		perimetroM: lados.reduce((s, l) => s + l, 0),
		ladosM: lados
	};
}

/** Azimut plano: 0 = Norte, 90 = Este, en sentido horario (grados). */
export function azimut(a: Punto, b: Punto): number {
	const de = b.este - a.este;
	const dn = b.norte - a.norte;
	if (!Number.isFinite(de) || !Number.isFinite(dn)) throw new Error('Coordenadas no finitas');
	if (Math.hypot(de, dn) <= 1e-12) throw new Error('Los puntos coinciden');
	const grados = (Math.atan2(de, dn) * 180) / Math.PI;
	return ((grados % 360) + 360) % 360;
}

/** Ángulo en grados, minutos y segundos, con el redondeo llevado a minutos y grados. */
export function formatoGms(grados: number, decimalesSegundos = 0): string {
	const factor = 10 ** decimalesSegundos;
	const totalSegundos = Math.round(Math.abs(grados) * 3600 * factor) / factor;
	const g = Math.floor(totalSegundos / 3600);
	const m = Math.floor((totalSegundos - g * 3600) / 60);
	const s = totalSegundos - g * 3600 - m * 60;
	const ancho = decimalesSegundos > 0 ? 3 + decimalesSegundos : 2;
	const seg = s.toFixed(decimalesSegundos).padStart(ancho, '0');
	return `${String(g).padStart(2, '0')}°${String(m).padStart(2, '0')}'${seg}"`;
}

/** Rumbo cuadrantal (p. ej. N 36°52'12" E). Los casos N/S exactos usan el cuadrante E, como el complemento. */
export function rumbo(
	a: Punto,
	b: Punto,
	opciones: { formato?: FormatoRumbo; decimales?: number } = {}
): string {
	const { formato = 'gms', decimales = formato === 'gms' ? 0 : 2 } = opciones;
	const az = azimut(a, b);
	let ns: 'N' | 'S';
	let ew: 'E' | 'W';
	let angulo: number;
	if (az <= 90) [ns, ew, angulo] = ['N', 'E', az];
	else if (az <= 180) [ns, ew, angulo] = ['S', 'E', 180 - az];
	else if (az <= 270) [ns, ew, angulo] = ['S', 'W', az - 180];
	else [ns, ew, angulo] = ['N', 'W', 360 - az];
	const texto = formato === 'gms' ? formatoGms(angulo, decimales) : `${angulo.toFixed(decimales)}°`;
	return `${ns} ${texto} ${ew}`;
}

export type Segmento = {
	inicio: string;
	fin: string;
	horizontalM: number;
	inclinadaM: number;
	desnivelM: number;
	pendientePct: number;
	azimutGrados: number;
	rumbo: string;
};

export function segmento(
	a: Punto,
	b: Punto,
	opciones?: { formato?: FormatoRumbo; decimales?: number }
): Segmento {
	const horizontal = Math.hypot(b.este - a.este, b.norte - a.norte);
	if (horizontal <= 1e-12) throw new Error('No se puede medir un segmento de longitud cero');
	const desnivel = (b.cota ?? 0) - (a.cota ?? 0);
	return {
		inicio: a.nombre,
		fin: b.nombre,
		horizontalM: horizontal,
		inclinadaM: Math.hypot(horizontal, desnivel),
		desnivelM: desnivel,
		pendientePct: (desnivel / horizontal) * 100,
		azimutGrados: azimut(a, b),
		rumbo: rumbo(a, b, opciones)
	};
}

/** Cuadro de rumbos y distancias de una parcela (valida que sea un polígono simple). */
export function ladosParcela(
	puntos: readonly Punto[],
	opciones?: { formato?: FormatoRumbo; decimales?: number }
): Segmento[] {
	medir(puntos);
	return puntos.map((p, i) => segmento(p, puntos[(i + 1) % puntos.length], opciones));
}

/** Ángulos interiores de un polígono simple; los vértices cóncavos dan más de 180°. */
export function angulosInteriores(puntos: readonly Punto[]): number[] {
	medir(puntos);
	const n = puntos.length;
	let doble = 0;
	for (let i = 0; i < n; i++) {
		const q = puntos[(i + 1) % n];
		doble += puntos[i].este * q.norte - q.este * puntos[i].norte;
	}
	const giro = doble > 0 ? 1 : -1;
	return puntos.map((p, i) => {
		const ant = puntos[(i - 1 + n) % n];
		const sig = puntos[(i + 1) % n];
		const ax = ant.este - p.este;
		const ay = ant.norte - p.norte;
		const bx = sig.este - p.este;
		const by = sig.norte - p.norte;
		const cruz = ax * by - ay * bx;
		const estandar = (Math.atan2(Math.abs(cruz), ax * bx + ay * by) * 180) / Math.PI;
		return cruz * giro > 1e-12 ? 360 - estandar : estandar;
	});
}

const numero = (valor: number, decimales: number) =>
	valor.toLocaleString('es-PA', {
		minimumFractionDigits: decimales,
		maximumFractionDigits: decimales
	});

/** Área en formato ANATI: hectáreas enteras más el resto en m² (p. ej. «1 HAS + 2,345.68 m²»). */
export function areaAnati(areaM2: number, decimales = 2): string {
	const factor = 10 ** decimales;
	const redondeada = Math.round(areaM2 * factor) / factor;
	const has = Math.floor(redondeada / 10000);
	const resto = Math.round((redondeada - has * 10000) * factor) / factor;
	return `${numero(has, 0)} HAS + ${numero(resto, decimales)} m²`;
}
