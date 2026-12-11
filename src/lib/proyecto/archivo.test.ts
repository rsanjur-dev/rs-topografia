import { describe, expect, it } from 'vitest';
import { leerSight } from '#lib/sight/sight';
import { dibujoDesdeInforme } from './dibujo';
import { agregarPunto } from './edicion';
import { aProyecto, desdeProyecto, leerRstopo, nombreDeArchivo, escribirRstopo } from './archivo';

const SIGHT = [
	'Start',
	'\t1\t\t1000.000\t2000.000\t12.0',
	'\t2\t\t1000.000\t2010.000\t12.0',
	'\t3\t\t1005.000\t2010.000\t12.0',
	'\t4\t\t1005.000\t2000.000\t12.0',
	'\t1\t\t1000.000\t2000.000\t12.0',
	'Area = 50.5000 Sq. Meters',
	'Start',
	'\t20\t\t1100\t2100\t0',
	'\t21\t\t1100\t2105\t0',
	''
].join('\n');

const dibujo = agregarPunto(dibujoDesdeInforme(leerSight(SIGHT)), {
	nombre: '30',
	este: 2050.5,
	norte: 1050.25
});

describe('aProyecto', () => {
	it('arma el JSON versión 1 con puntos por id y trazos que los referencian', () => {
		const p = aProyecto(dibujo, 'Finca');
		expect(p).toMatchObject({ formato: 'rstopo', version: 1, nombre: 'Finca', unidades: 'm' });
		expect(p.puntos).toHaveLength(7);
		expect(p.puntos[0]).toEqual({ id: 'p1', nombre: '1', este: 2000, norte: 1000, cota: 12 });
		expect(p.trazos[0]).toEqual({
			id: 't1',
			nombre: 'Recorrido 1',
			puntos: ['p1', 'p2', 'p3', 'p4'],
			cerrado: true,
			areaInformeM2: 50.5
		});
		expect(p.trazos[1]).toMatchObject({ puntos: ['p5', 'p6'], cerrado: false });
		expect(p.crs).toBeUndefined();
	});

	it('marca UTM 17N cuando el dibujo cae en Panamá', () => {
		const panama = agregarPunto(
			{ puntos: [], recorridos: [] },
			{ nombre: '1', este: 660000, norte: 990000 }
		);
		expect(aProyecto(panama, 'x').crs).toBe('EPSG:32617');
	});
});

describe('desdeProyecto', () => {
	it('ida y vuelta: recupera puntos, recorridos y la medición de las parcelas', () => {
		const vuelta = desdeProyecto(aProyecto(dibujo, 'Finca'));
		expect(vuelta.puntos).toEqual(dibujo.puntos);
		expect(vuelta.recorridos.map((r) => r.nombre)).toEqual(['Recorrido 1', 'Recorrido 2']);
		expect(vuelta.recorridos[0].medicion?.areaM2).toBeCloseTo(50, 9);
		expect(vuelta.recorridos[0].areaDeclaradaM2).toBe(50.5);
		expect(vuelta.recorridos[1].medicion).toBeNull();
	});
});

describe('leerRstopo', () => {
	it('lee lo que escribe escribirRstopo', () => {
		const { dibujo: d, nombre } = leerRstopo(escribirRstopo(dibujo, 'Finca'));
		expect(nombre).toBe('Finca');
		expect(d.puntos).toHaveLength(7);
	});

	it('guarda y recupera la descripción del punto', () => {
		const conDescripcion = agregarPunto(dibujo, {
			nombre: '31',
			este: 1,
			norte: 2,
			descripcion: 'poste'
		});
		const texto = escribirRstopo(conDescripcion, 'Finca');
		expect(JSON.parse(texto).puntos.at(-1).descripcion).toBe('poste');
		expect(JSON.parse(texto).puntos[0]).not.toHaveProperty('descripcion');
		expect(leerRstopo(texto).dibujo.puntos.at(-1)?.descripcion).toBe('poste');
	});

	it('rechaza una descripción que no es texto', () => {
		const p = aProyecto(dibujo, 'X');
		(p.puntos[0] as { descripcion?: unknown }).descripcion = 5;
		expect(() => leerRstopo(JSON.stringify(p))).toThrow('datos inválidos');
	});

	it('rechaza archivos que no son de RS Topografía o de una versión más nueva', () => {
		expect(() => leerRstopo('hola')).toThrow('no es un proyecto de RS Topografía');
		expect(() => leerRstopo('{"formato":"otro"}')).toThrow('no es un proyecto de RS Topografía');
		expect(() => leerRstopo('{"formato":"rstopo","version":2,"puntos":[],"trazos":[]}')).toThrow(
			'versión más nueva'
		);
	});

	it('rechaza puntos con coordenadas inválidas o trazos que apuntan a puntos que no existen', () => {
		const malo = (o: object) =>
			JSON.stringify({ formato: 'rstopo', version: 1, nombre: 'x', unidades: 'm', ...o });
		expect(() =>
			leerRstopo(malo({ puntos: [{ id: 'a', nombre: '1', este: 'x', norte: 0 }], trazos: [] }))
		).toThrow('punto 1');
		expect(() =>
			leerRstopo(
				malo({
					puntos: [{ id: 'a', nombre: '1', este: 0, norte: 0 }],
					trazos: [{ id: 't', puntos: ['a', 'zz'], cerrado: false }]
				})
			)
		).toThrow('trazo');
	});
});

describe('nombreDeArchivo', () => {
	it('quita la extensión y deja un nombre por defecto', () => {
		expect(nombreDeArchivo('Finca López.rstopo')).toBe('Finca López');
		expect(nombreDeArchivo('levantamiento.asc')).toBe('levantamiento');
		expect(nombreDeArchivo('')).toBe('Proyecto');
	});
});
