// Formato .rstopo versión 1 (spec §5 y §6): un JSON con puntos por id y trazos que los referencian.

import { medir, type Medicion, type Punto } from '#lib/core/geometria';
import { enPanama } from '#lib/geo/panama';
import { cajaDibujo, type Dibujo, type RecorridoDibujo } from './dibujo';

export type PuntoArchivo = Punto & { id: string };
export type TrazoArchivo = {
	id: string;
	/** (propuesta) nombre del recorrido, p. ej. el de Sight. */
	nombre?: string;
	puntos: string[];
	cerrado: boolean;
	/** (propuesta) el recorrido de Sight tenía arcos: no se mide. */
	tieneArcos?: true;
	/** (propuesta) área que traía el informe, para compararla en Medir. */
	areaInformeM2?: number;
};
export type Proyecto = {
	formato: 'rstopo';
	version: 1;
	nombre: string;
	crs?: string;
	unidades: 'm';
	puntos: PuntoArchivo[];
	trazos: TrazoArchivo[];
};

export const EXTENSION = '.rstopo';

export function aProyecto(d: Dibujo, nombre: string): Proyecto {
	const ids = new Map<string, string>();
	const puntos = d.puntos.map((p, i) => {
		const id = `p${i + 1}`;
		ids.set(p.nombre, id);
		const punto: PuntoArchivo = { id, nombre: p.nombre, este: p.este, norte: p.norte };
		if (p.cota !== undefined) punto.cota = p.cota;
		if (p.descripcion) punto.descripcion = p.descripcion;
		return punto;
	});
	const trazos = d.recorridos.map((r, i) => {
		const trazo: TrazoArchivo = {
			id: `t${i + 1}`,
			nombre: r.nombre,
			puntos: r.vertices.map((v) => {
				const id = ids.get(v.nombre);
				if (!id)
					throw new Error(`El recorrido ${r.nombre} usa el punto ${v.nombre}, que no existe`);
				return id;
			}),
			cerrado: r.cerrado
		};
		if (r.tieneArcos) trazo.tieneArcos = true;
		if (r.areaDeclaradaM2 !== undefined) trazo.areaInformeM2 = r.areaDeclaradaM2;
		return trazo;
	});
	const proyecto: Proyecto = {
		formato: 'rstopo',
		version: 1,
		nombre,
		unidades: 'm',
		puntos,
		trazos
	};
	// (propuesta) Si todo el dibujo cae en el rango UTM de Panamá, se marca como UTM 17N.
	const caja = cajaDibujo(d);
	if (caja && enPanama(caja.minE, caja.minN) && enPanama(caja.maxE, caja.maxN)) {
		proyecto.crs = 'EPSG:32617';
	}
	return proyecto;
}

function medicionDe(vertices: Punto[], cerrado: boolean, tieneArcos: boolean): Medicion | null {
	if (!cerrado || tieneArcos) return null;
	try {
		return medir(vertices);
	} catch {
		return null;
	}
}

export function desdeProyecto(p: Proyecto): Dibujo {
	const porId = new Map<string, Punto>();
	const puntos = p.puntos.map(({ id, ...punto }) => {
		porId.set(id, punto);
		return punto;
	});
	const recorridos = p.trazos.map((t, i): RecorridoDibujo => {
		const vertices = t.puntos.map((id) => porId.get(id)!);
		const recorrido: RecorridoDibujo = {
			nombre: t.nombre ?? `Recorrido ${i + 1}`,
			vertices,
			cerrado: t.cerrado,
			tieneArcos: !!t.tieneArcos,
			medicion: medicionDe(vertices, t.cerrado, !!t.tieneArcos)
		};
		if (t.areaInformeM2 !== undefined) recorrido.areaDeclaradaM2 = t.areaInformeM2;
		return recorrido;
	});
	return { puntos, recorridos };
}

export function escribirRstopo(d: Dibujo, nombre: string): string {
	return JSON.stringify(aProyecto(d, nombre), null, 1) + '\n';
}

const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Lee y valida un .rstopo; lanza un error en español si algo no cuadra. */
export function leerRstopo(texto: string): { dibujo: Dibujo; nombre: string } {
	let datos: unknown;
	try {
		datos = JSON.parse(texto);
	} catch {
		throw new Error('El archivo no es un proyecto de RS Topografía');
	}
	const p = datos as Partial<Proyecto> | null;
	if (!p || typeof p !== 'object' || p.formato !== 'rstopo') {
		throw new Error('El archivo no es un proyecto de RS Topografía');
	}
	if (p.version !== 1) {
		throw new Error('El proyecto es de una versión más nueva de RS Topografía; actualiza la app');
	}
	if (!Array.isArray(p.puntos) || !Array.isArray(p.trazos)) {
		throw new Error('El proyecto está incompleto');
	}
	const ids = new Set<string>();
	const nombres = new Set<string>();
	for (const punto of p.puntos) {
		const nombre = String(punto?.nombre ?? '');
		if (
			typeof punto?.id !== 'string' ||
			!nombre ||
			!esNumero(punto.este) ||
			!esNumero(punto.norte) ||
			(punto.cota !== undefined && !esNumero(punto.cota)) ||
			(punto.descripcion !== undefined && typeof punto.descripcion !== 'string')
		) {
			throw new Error(`El punto ${nombre || 'sin nombre'} tiene datos inválidos`);
		}
		if (ids.has(punto.id) || nombres.has(nombre)) {
			throw new Error(`El punto ${nombre} está repetido`);
		}
		ids.add(punto.id);
		nombres.add(nombre);
	}
	for (const trazo of p.trazos) {
		if (
			!Array.isArray(trazo?.puntos) ||
			typeof trazo.cerrado !== 'boolean' ||
			!trazo.puntos.every((id) => ids.has(id))
		) {
			throw new Error(`El trazo ${trazo?.nombre ?? trazo?.id ?? ''} usa puntos que no existen`);
		}
	}
	return {
		dibujo: desdeProyecto(p as Proyecto),
		nombre: typeof p.nombre === 'string' && p.nombre ? p.nombre : 'Proyecto'
	};
}

export function nombreDeArchivo(archivo: string): string {
	return archivo.replace(/\.[^.]+$/, '').trim() || 'Proyecto';
}
