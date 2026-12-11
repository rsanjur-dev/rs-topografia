import { describe, expect, it } from 'vitest';
import { enPanama, VISTA_PANAMA } from './panama';
import { utm17AGeo } from './utm';

describe('enPanama', () => {
	it('reconoce coordenadas UTM de Panamá', () => {
		expect(enPanama(660000, 990000)).toBe(true);
		expect(enPanama(350000, 920000)).toBe(true);
	});

	it('descarta coordenadas locales o de otro sitio', () => {
		expect(enPanama(0, 0)).toBe(false);
		expect(enPanama(1000, 2000)).toBe(false);
		expect(enPanama(500000, 4000000)).toBe(false);
	});

	it('la vista inicial cae en la ciudad de Panamá', () => {
		const g = utm17AGeo(VISTA_PANAMA.centroEste, VISTA_PANAMA.centroNorte);
		expect(g.lat).toBeCloseTo(8.95, 1);
		expect(g.lon).toBeCloseTo(-79.54, 1);
	});
});
