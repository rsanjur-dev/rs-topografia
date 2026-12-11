// Teselas Web Mercator (esquema XYZ de 256 px) colocadas sobre el plano en UTM 17N.

import { aPantalla, aMundo, type Vista } from '#lib/plano/vista';
import { geoAUtm17, utm17AGeo, type Geo } from './utm';

const MERCATOR_M_POR_PX_Z0 = 156543.03392804097; // en el ecuador, teselas de 256 px
export const ZOOM_MAX = 19;
export const TESELAS_MAX = 64;

export type Punto2 = { x: number; y: number };
/** Una tesela y dónde caen tres de sus esquinas en la pantalla. */
export type TeselaEnPantalla = {
	z: number;
	x: number;
	y: number;
	no: Punto2;
	ne: Punto2;
	so: Punto2;
};

/** Posición fraccionaria de un punto en la grilla de teselas del zoom z. */
export function geoATesela(lat: number, lon: number, z: number): Punto2 {
	const n = 2 ** z;
	const phi = (lat * Math.PI) / 180;
	return {
		x: ((lon + 180) / 360) * n,
		y: ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n
	};
}

/** Latitud y longitud de un punto de la grilla (x, y enteros = esquina noroeste). */
export function teselaAGeo(x: number, y: number, z: number): Geo {
	const n = 2 ** z;
	return {
		lon: (x / n) * 360 - 180,
		lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI
	};
}

/** Zoom de teselas que da al menos la resolución de la pantalla (escala en px por metro). */
export function zoomParaEscala(escala: number, lat: number): number {
	const z = Math.ceil(Math.log2(MERCATOR_M_POR_PX_Z0 * Math.cos((lat * Math.PI) / 180) * escala));
	return Math.min(ZOOM_MAX, Math.max(0, z));
}

/** Teselas que cubren la pantalla, con sus esquinas ya proyectadas a píxeles. */
export function teselasVisibles(v: Vista, ancho: number, alto: number): TeselaEnPantalla[] {
	// Bordes de la pantalla (esquinas y puntos medios) en latitud y longitud.
	const bordes: Geo[] = [];
	for (const fx of [0, 0.5, 1])
		for (const fy of [0, 0.5, 1]) {
			const m = aMundo(v, ancho, alto, fx * ancho, fy * alto);
			bordes.push(utm17AGeo(m.este, m.norte));
		}
	const centro = bordes[4];
	let z = zoomParaEscala(v.escala, centro.lat);

	for (; z >= 0; z--) {
		const n = 2 ** z;
		const ts = bordes.map((g) => geoATesela(g.lat, g.lon, z));
		const x0 = Math.max(0, Math.floor(Math.min(...ts.map((t) => t.x))));
		const x1 = Math.min(n - 1, Math.floor(Math.max(...ts.map((t) => t.x))));
		const y0 = Math.max(0, Math.floor(Math.min(...ts.map((t) => t.y))));
		const y1 = Math.min(n - 1, Math.floor(Math.max(...ts.map((t) => t.y))));
		if ((x1 - x0 + 1) * (y1 - y0 + 1) > TESELAS_MAX) continue;

		const pantalla = (x: number, y: number) => {
			const g = teselaAGeo(x, y, z);
			const u = geoAUtm17(g.lat, g.lon);
			return aPantalla(v, ancho, alto, u.este, u.norte);
		};
		const lista: TeselaEnPantalla[] = [];
		for (let y = y0; y <= y1; y++)
			for (let x = x0; x <= x1; x++)
				lista.push({ z, x, y, no: pantalla(x, y), ne: pantalla(x + 1, y), so: pantalla(x, y + 1) });
		return lista;
	}
	return [];
}
