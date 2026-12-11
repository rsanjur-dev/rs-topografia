import { describe, expect, it } from 'vitest';
import { geoATesela, teselaAGeo, teselasVisibles, zoomParaEscala } from './teselas';
import { geoAUtm17 } from './utm';

describe('geoATesela y teselaAGeo', () => {
	it('el origen de la tesela 0 es la esquina noroeste del mundo', () => {
		const g = teselaAGeo(0, 0, 0);
		expect(g.lon).toBe(-180);
		expect(g.lat).toBeCloseTo(85.0511287798, 8);
	});

	it('son inversas', () => {
		const t = geoATesela(8.98, -79.52, 17);
		const g = teselaAGeo(t.x, t.y, 17);
		expect(g.lat).toBeCloseTo(8.98, 10);
		expect(g.lon).toBeCloseTo(-79.52, 10);
	});

	it('ubica Ciudad de Panamá en la tesela esperada a zoom 10', () => {
		const t = geoATesela(8.98, -79.52, 10);
		expect(Math.floor(t.x)).toBe(285);
		expect(Math.floor(t.y)).toBe(486);
	});
});

describe('zoomParaEscala', () => {
	it('elige un zoom con al menos la resolución de la pantalla', () => {
		// 1 px por metro cerca del ecuador ≈ zoom 17 (1,19 m/px a 256 px).
		expect(zoomParaEscala(1, 9)).toBe(18);
		expect(zoomParaEscala(0.01, 9)).toBe(11);
	});

	it('no pasa de los límites', () => {
		expect(zoomParaEscala(1e6, 9)).toBe(19);
		expect(zoomParaEscala(1e-9, 9)).toBe(0);
	});
});

describe('teselasVisibles', () => {
	const centro = geoAUtm17(8.98, -79.52);
	const vista = { centroEste: centro.este, centroNorte: centro.norte, escala: 1 };

	it('cubre la pantalla con teselas del zoom elegido', () => {
		const t = teselasVisibles(vista, 800, 600);
		expect(t.length).toBeGreaterThan(0);
		expect(t.length).toBeLessThanOrEqual(64);
		expect(new Set(t.map((x) => x.z))).toEqual(new Set([18]));
		// Alguna tesela contiene el centro de la pantalla.
		const contiene = t.some((x) => {
			const minX = Math.min(x.no.x, x.ne.x, x.so.x);
			const maxX = Math.max(x.no.x, x.ne.x, x.so.x) + (x.ne.x - x.no.x);
			const minY = Math.min(x.no.y, x.ne.y, x.so.y);
			const maxY = Math.max(x.no.y, x.ne.y, x.so.y);
			return minX <= 400 && 400 <= maxX && minY <= 300 && 300 <= maxY;
		});
		expect(contiene).toBe(true);
	});

	it('cada tesela mide unos 256 px / 2 en pantalla y está casi alineada al Norte', () => {
		const [t] = teselasVisibles(vista, 800, 600);
		const ancho = Math.hypot(t.ne.x - t.no.x, t.ne.y - t.no.y);
		expect(ancho).toBeGreaterThan(100);
		expect(ancho).toBeLessThan(300);
		// La convergencia de meridianos en Panamá es menor a 1°.
		expect(Math.abs(Math.atan2(t.ne.y - t.no.y, t.ne.x - t.no.x))).toBeLessThan(Math.PI / 180);
	});

	it('no pide teselas fuera de rango ni demasiadas', () => {
		const lejos = { ...vista, escala: 1e-5 };
		const t = teselasVisibles(lejos, 4000, 4000);
		expect(t.length).toBeLessThanOrEqual(64);
		for (const x of t) {
			expect(x.x).toBeGreaterThanOrEqual(0);
			expect(x.y).toBeGreaterThanOrEqual(0);
			expect(x.x).toBeLessThan(2 ** x.z);
			expect(x.y).toBeLessThan(2 ** x.z);
		}
	});
});
