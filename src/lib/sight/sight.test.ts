// Mismas pruebas sintéticas que tests/test_sight.py de freecad-topografia.
// No incluir levantamientos privados de muestra.
import { describe, expect, it } from 'vitest';
import { decodificarInforme, leerSight, parcelasCerradas, verticesDe } from './sight';

describe('lector de Sight Survey', () => {
	it('lee Norte/Este y separa dos parcelas', () => {
		const texto = [
			'Start',
			'\t1\t\t1000.000\t2000.000\t12.0',
			'IN\tN 90° E\t10',
			'\t2\t\t1000.000\t2010.000\t12.0',
			'IN\tN 0° E\t5',
			'\t3\t\t1005.000\t2010.000\t12.0',
			'IN\tS 90° W\t10',
			'\t4\t\t1005.000\t2000.000\t12.0',
			'IN\tS 0° E\t5',
			'\t1\t\t1000.000\t2000.000\t12.0',
			'Area = 50.0000 Sq. Meters or 0.0050 Hectares',
			'Start',
			'\t10\t\t50\t20\t3',
			'IN\tN 90 E\t4',
			'\t11\t\t50\t24\t3',
			'IN\tN 0 E\t3',
			'\t12\t\t53\t24\t3',
			'IN\tS 90 W\t4',
			'\t13\t\t53\t20\t3',
			'IN\tS 0 E\t3',
			'\t10\t\t50\t20\t3',
			'Area = 12.0000 Sq. Meters',
			''
		].join('\n');
		const informe = leerSight(texto);
		const cerradas = parcelasCerradas(informe);
		expect(cerradas).toHaveLength(2);
		expect(verticesDe(cerradas[0].recorrido)[0]).toEqual({
			nombre: '1',
			este: 2000,
			norte: 1000,
			cota: 12
		});
		expect(cerradas[0].medicion.areaM2).toBeCloseTo(50);
		expect(cerradas[0].medicion.perimetroM).toBeCloseTo(30);
		expect(cerradas[0].recorrido.areaDeclaradaM2).toBe(50);
		expect(cerradas[1].medicion.areaM2).toBeCloseTo(12);
	});

	it('un recorrido abierto no es parcela', () => {
		const informe = leerSight('Start\n1,0,0,0\nIN\tN 90 E\t5\n2,0,5,0\n');
		expect(informe.recorridos).toHaveLength(1);
		expect(parcelasCerradas(informe)).toEqual([]);
	});

	it('catálogo ASCII con coma final', () => {
		const informe = leerSight('1,0,0,0,\n2,-32.22,18.65,0,\n');
		expect(informe.puntos[1].punto.este).toBe(18.65);
		expect(informe.puntos[1].punto.norte).toBe(-32.22);
		expect(parcelasCerradas(informe)).toEqual([]);
	});

	it('descripción después de las coordenadas', () => {
		const informe = leerSight('1,100,200,3,--------\n2,101,201,4,poste\n3,102,202,5,\n');
		expect(informe.puntos).toHaveLength(3);
		expect(informe.puntos[0].punto).toEqual({ nombre: '1', este: 200, norte: 100, cota: 3 });
		expect(informe.puntos[1].descripcion).toBe('poste');
		expect(informe.recorridos).toEqual([]);
	});

	it('los arcos no se convierten en cuerdas en silencio', () => {
		const informe = leerSight(
			'Go to\n1\t0\t0\t0\n' +
				'IN\tN 90 E\t10\n2\t0\t10\t0\n' +
				'Arc\t10\tCentral Angle\t90\n' +
				'IN\tS 0 E\t10\n3\t10\t10\t0\n' +
				'IN\tS 90 W\t10\n4\t10\t0\t0\n' +
				'IN\tN 0 E\t10\n1\t0\t0\t0\n'
		);
		expect(informe.recorridos[0].tieneArcos).toBe(true);
		expect(parcelasCerradas(informe)).toEqual([]);
		expect(informe.avisos.some((a) => a.includes('arcos'))).toBe(true);
	});

	it('conserva un punto redefinido y avisa', () => {
		const informe = leerSight('1,0,0,0\n1,2,3,4\n');
		expect(informe.puntos).toHaveLength(2);
		expect(informe.avisos.some((a) => a.includes('redefinido'))).toBe(true);
	});

	it('permite elegir el orden de coordenadas', () => {
		const informe = leerSight('1,10,20,5\n', 'EN');
		expect(informe.puntos[0].punto).toEqual({ nombre: '1', este: 10, norte: 20, cota: 5 });
		// @ts-expect-error orden inválido
		expect(() => leerSight('1,10,20,5\n', 'raro')).toThrow();
	});

	it('avisa de puntos a más de 100 km del resto', () => {
		const informe = leerSight('1,1000,1000,0\n2,1010,1000,0\n3,1000,1010,0\n4,250000,1000,0\n');
		expect(informe.avisos.some((a) => a.includes('Punto 4') && a.includes('100 km'))).toBe(true);
	});

	it('sin coordenadas reconocibles da error', () => {
		expect(() => leerSight('hola\nmundo\n')).toThrow(/No se encontraron/);
	});
});

describe('decodificar informe', () => {
	it('rechaza binarios', () => {
		expect(() => decodificarInforme(new Uint8Array([1, 0, 109, 121]))).toThrow(/binario/);
	});

	it('rechaza archivos de más de 10 MiB', () => {
		expect(() => decodificarInforme(new Uint8Array(10 * 1024 * 1024 + 1))).toThrow(/grande/);
	});

	it('lee Windows-1252 heredado', () => {
		// «Cañada» en Windows-1252: ñ = 0xF1.
		const bytes = new Uint8Array([0x31, 0x09, 0x43, 0x61, 0xf1, 0x61, 0x64, 0x61, 0x09, 0x35]);
		expect(decodificarInforme(bytes)).toContain('Cañada');
	});

	it('quita el BOM de UTF-8', () => {
		const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x31, 0x2c, 0x30]);
		expect(decodificarInforme(bytes)).toBe('1,0');
	});
});
