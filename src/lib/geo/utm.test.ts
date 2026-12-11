import { describe, expect, it } from 'vitest';
import { geoAUtm17, utm17AGeo } from './utm';

// Valores de referencia calculados con PROJ (pyproj, EPSG:32617 → EPSG:4326).
const referencia = [
	{ este: 500000, norte: 0, lat: 0, lon: -81 },
	{ este: 660000, norte: 990000, lat: 8.953250635, lon: -79.544652622 },
	{ este: 662000, norte: 993000, lat: 8.980304973, lon: -79.526355499 },
	{ este: 350000, norte: 920000, lat: 8.320608886, lon: -82.362133245 },
	{ este: 800000, norte: 1050000, lat: 9.488139383, lon: -78.267816813 },
	{ este: 166021.4431, norte: 1000000, lat: 9.03398046, lon: -84.037466133 }
];

// 1e-8 grados son menos de 2 mm sobre el terreno.
const GRADOS = 1e-8;

describe('utm17AGeo', () => {
	it.each(referencia)('convierte E $este, N $norte como PROJ', ({ este, norte, lat, lon }) => {
		const g = utm17AGeo(este, norte);
		expect(Math.abs(g.lat - lat)).toBeLessThan(GRADOS);
		expect(Math.abs(g.lon - lon)).toBeLessThan(GRADOS);
	});
});

describe('geoAUtm17', () => {
	it.each(referencia)(
		'vuelve a E $este, N $norte con error menor a 1 mm',
		({ este, norte, lat, lon }) => {
			const u = geoAUtm17(lat, lon);
			expect(Math.abs(u.este - este)).toBeLessThan(0.002);
			expect(Math.abs(u.norte - norte)).toBeLessThan(0.002);
		}
	);

	it('ida y vuelta exacta en Panamá', () => {
		const u = geoAUtm17(8.5, -80.25);
		const g = utm17AGeo(u.este, u.norte);
		expect(g.lat).toBeCloseTo(8.5, 10);
		expect(g.lon).toBeCloseTo(-80.25, 10);
	});
});
