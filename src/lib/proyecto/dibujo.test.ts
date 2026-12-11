import { describe, expect, it } from 'vitest';
import { leerSight } from '#lib/sight/sight';
import { cajaDibujo, dibujoDesdeInforme, parcelaEn, resumenParcela, vistaParaCaja } from './dibujo';

// Dos parcelas (10 × 5 m y 4 × 3 m) y un recorrido abierto, en Norte/Este como Sight.
const TEXTO = [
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
	'Area = 50.5000 Sq. Meters',
	'Start',
	'\t10\t\t1050\t2020\t3',
	'IN\tN 90 E\t4',
	'\t11\t\t1050\t2024\t3',
	'IN\tN 0 E\t3',
	'\t12\t\t1053\t2024\t3',
	'IN\tS 90 W\t4',
	'\t13\t\t1053\t2020\t3',
	'IN\tS 0 E\t3',
	'\t10\t\t1050\t2020\t3',
	'Area = 12.0000 Sq. Meters',
	'Start',
	'\t20\t\t1100\t2100\t0',
	'IN\tN 90 E\t5',
	'\t21\t\t1100\t2105\t0',
	''
].join('\n');

const dibujo = dibujoDesdeInforme(leerSight(TEXTO));

describe('dibujoDesdeInforme', () => {
	it('junta los puntos sin repetir y conserva los recorridos', () => {
		expect(dibujo.puntos.map((p) => p.nombre)).toEqual([
			'1',
			'2',
			'3',
			'4',
			'10',
			'11',
			'12',
			'13',
			'20',
			'21'
		]);
		expect(dibujo.recorridos).toHaveLength(3);
		expect(dibujo.recorridos.map((r) => r.cerrado)).toEqual([true, true, false]);
	});

	it('conserva la descripción de Sight y descarta la vacía o de guiones', () => {
		const d = dibujoDesdeInforme(
			leerSight('1,100,200,3,--------\n2,101,201,4,poste\n3,102,202,5,\n')
		);
		expect(d.puntos.map((q) => q.descripcion)).toEqual([undefined, 'poste', undefined]);
		expect(d.puntos[0]).not.toHaveProperty('descripcion');
	});

	it('mide las parcelas cerradas y no los recorridos abiertos', () => {
		expect(dibujo.recorridos[0].medicion?.areaM2).toBeCloseTo(50);
		expect(dibujo.recorridos[2].medicion).toBeNull();
	});
});

describe('cajaDibujo y vistaParaCaja', () => {
	it('encierra todos los puntos', () => {
		expect(cajaDibujo(dibujo)).toEqual({ minE: 2000, maxE: 2105, minN: 1000, maxN: 1100 });
	});

	it('centra el dibujo y lo hace caber con margen', () => {
		const v = vistaParaCaja(cajaDibujo(dibujo)!, 400, 800);
		expect(v.centroEste).toBeCloseTo(2052.5);
		expect(v.centroNorte).toBeCloseTo(1050);
		// 105 m de ancho deben caber en 400 px con margen.
		expect(105 * v.escala).toBeLessThan(400);
		expect(105 * v.escala).toBeGreaterThan(300);
	});

	it('un solo punto da una vista razonable', () => {
		const v = vistaParaCaja({ minE: 5, maxE: 5, minN: 7, maxN: 7 }, 400, 400);
		expect(v.centroEste).toBe(5);
		expect(Number.isFinite(v.escala)).toBe(true);
		// Propuesta: se ven al menos 50 m alrededor, no un acercamiento al milímetro.
		expect(400 / v.escala).toBeGreaterThanOrEqual(50);
	});

	it('sin puntos no hay caja', () => {
		expect(cajaDibujo({ puntos: [], recorridos: [] })).toBeNull();
	});
});

describe('parcelaEn', () => {
	it('encuentra la parcela que contiene el punto tocado', () => {
		expect(parcelaEn(dibujo, 2005, 1002)).toBe(0);
		expect(parcelaEn(dibujo, 2022, 1051)).toBe(1);
	});

	it('fuera de toda parcela no encuentra nada', () => {
		expect(parcelaEn(dibujo, 2050, 1030)).toBe(-1);
	});
});

describe('resumenParcela', () => {
	it('da área en m², ha y formato ANATI, perímetro y cuadro de rumbos', () => {
		const r = resumenParcela(dibujo.recorridos[0])!;
		expect(r.areaM2).toBeCloseTo(50);
		expect(r.areaHa).toBeCloseTo(0.005);
		expect(r.anati).toBe('0 HAS + 50.00 m²');
		expect(r.perimetroM).toBeCloseTo(30);
		expect(r.lados).toHaveLength(4);
		expect(r.lados[0].rumbo).toBe('N 90°00\'00" E');
		expect(r.lados[0].horizontalM).toBeCloseTo(10);
	});

	it('compara con el área del informe', () => {
		const r = resumenParcela(dibujo.recorridos[0])!;
		expect(r.areaDeclaradaM2).toBe(50.5);
		expect(r.diferenciaM2).toBeCloseTo(-0.5);
		const exacta = resumenParcela(dibujo.recorridos[1])!;
		expect(exacta.diferenciaM2).toBeCloseTo(0);
	});

	it('un recorrido abierto no tiene resumen', () => {
		expect(resumenParcela(dibujo.recorridos[2])).toBeNull();
	});
});
