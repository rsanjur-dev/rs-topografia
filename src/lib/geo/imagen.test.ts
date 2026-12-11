import { describe, expect, it } from 'vitest';
import { proveedorEsri } from './imagen';

describe('proveedorEsri', () => {
	const esri = proveedorEsri('clave de prueba');

	it('pide World Imagery al servicio con clave, en orden z/y/x', () => {
		expect(esri.url(17, 36500, 62000)).toBe(
			'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/17/62000/36500?token=clave%20de%20prueba'
		);
	});

	it('trae la atribución que pide Esri', () => {
		expect(esri.atribucion).toContain('Powered by Esri');
		expect(esri.atribucion).toContain('Earthstar Geographics');
	});
});
