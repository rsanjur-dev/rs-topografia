<script lang="ts">
	import { asset } from '$app/paths';
	import { onMount } from 'svelte';
	import Plano from '#lib/plano/Plano.svelte';
	import BotonIcono from '#lib/ui/BotonIcono.svelte';
	import Icono from '#lib/ui/Icono.svelte';
	import { guardarModo, leerModo, type Modo } from '#lib/ui/preferencias';
	import { proveedorSatelital } from '#lib/geo/imagen';
	import { enPanama, VISTA_PANAMA } from '#lib/geo/panama';
	import type { Vista } from '#lib/plano/vista';
	import { decodificarInforme, type InformeSight } from '#lib/sight/sight';
	import VistaPreviaSight from '#lib/sight/VistaPreviaSight.svelte';
	import PanelMedir from '#lib/medir/PanelMedir.svelte';
	import DialogoPlano from '#lib/plano/DialogoPlano.svelte';
	import {
		cajaDibujo,
		dibujoDesdeInforme,
		parcelaEn,
		resumenParcela,
		vistaParaCaja,
		type Dibujo
	} from '#lib/proyecto/dibujo';
	import { agregarPunto, dibujoVacio, Historial, siguienteNombre } from '#lib/proyecto/edicion';
	import DialogoPunto from '#lib/proyecto/DialogoPunto.svelte';
	import {
		alternar,
		ordenPerimetral,
		puntoCercano,
		puntosEnRecuadro,
		trazar
	} from '#lib/proyecto/trazar';
	import { EXTENSION, escribirRstopo, leerRstopo, nombreDeArchivo } from '#lib/proyecto/archivo';
	import {
		Cancelado,
		elegirParaAbrir,
		guardarTexto,
		type ManijaArchivo
	} from '#lib/proyecto/disco';
	import { borrarCopia, guardarCopia, leerCopia } from '#lib/proyecto/recuperacion';
	import type { Punto } from '#lib/core/geometria';

	type Herramienta = 'seleccionar' | 'puntos' | 'trazar' | 'plano';

	const herramientas = [
		{ id: 'seleccionar', etiqueta: 'Seleccionar', icono: 'icons/herramientas/seleccionar.svg' },
		{ id: 'puntos', etiqueta: 'Puntos', icono: 'icons/herramientas/agregar-punto.svg' },
		{ id: 'trazar', etiqueta: 'Trazar', icono: 'icons/herramientas/trazar.svg' },
		{ id: 'plano', etiqueta: 'Plano', icono: 'icons/herramientas/generar-plano.svg' }
	] as const satisfies readonly { id: Herramienta; etiqueta: string; icono: string }[];

	let herramienta = $state<Herramienta>('seleccionar');
	let modo = $state<Modo>('simple');
	let menuAbierto = $state(false);
	let vista = $state<Vista>({ centroEste: 0, centroNorte: 0, escala: 4 });
	let satelital = $state(false);
	let aviso = $state('');
	let dibujo = $state<Dibujo | null>(null);
	const historial = new Historial<Dibujo | null>(null);
	let puedeDeshacer = $state(false);
	let puedeRehacer = $state(false);
	let escribiendoPunto = $state(false);
	/** Puntos elegidos para Trazar, en el orden de los toques (F4). */
	let elegidos = $state<string[]>([]);
	let eligiendoRecuadro = $state(false);
	let haciendoPlano = $state(false);
	let nombreProyecto = $state('Proyecto');
	let sinGuardar = $state(false);
	let manija: ManijaArchivo | null = null;
	let recuperado = $state(false);
	let seleccion = $state(-1);
	let porAbrir = $state<{ nombre: string; texto: string } | null>(null);
	let selectorArchivo: HTMLInputElement;
	const resumen = $derived(
		dibujo && seleccion >= 0 ? resumenParcela(dibujo.recorridos[seleccion]) : null
	);
	let acercaDe: HTMLDialogElement;
	let temporizadorAviso: ReturnType<typeof setTimeout> | undefined;

	onMount(() => {
		modo = leerModo(localStorage);
		if ('serviceWorker' in navigator) navigator.serviceWorker.register('/service-worker.js');
		const sinRed = () => apagarSatelital('Sin internet: apagué la vista satelital');
		window.addEventListener('offline', sinRed);
		recuperar();
		return () => window.removeEventListener('offline', sinRed);
	});

	/** Propuesta: al abrir la app vuelve el último trabajo, guardado o no (F7). */
	async function recuperar() {
		const copia = await leerCopia();
		if (copia && !dibujo) {
			try {
				const leido = leerRstopo(copia.texto);
				ponerDibujo(leido.dibujo, copia.nombre);
				sinGuardar = copia.sinGuardar;
				avisar(sinGuardar ? 'Recuperé tu trabajo sin guardar' : `Abrí ${copia.nombre}`);
			} catch {
				await borrarCopia();
			}
		}
		recuperado = true;
		// Archivos .rstopo abiertos desde el sistema con la app instalada.
		type Lanzamiento = { files: ManijaArchivo[] };
		const cola = (window as { launchQueue?: { setConsumer(f: (l: Lanzamiento) => void): void } })
			.launchQueue;
		cola?.setConsumer(async ({ files }) => {
			if (files[0] && confirmarReemplazo()) await abrirDesde(await files[0].getFile(), files[0]);
		});
	}

	// Autoguardado: una copia en el navegador poco después de cada cambio.
	$effect(() => {
		if (!recuperado) return;
		const d = dibujo;
		const copia = d && {
			texto: escribirRstopo(d, nombreProyecto),
			nombre: nombreProyecto,
			sinGuardar,
			fecha: Date.now()
		};
		const espera = setTimeout(() => (copia ? guardarCopia(copia) : borrarCopia()), 800);
		return () => clearTimeout(espera);
	});

	function apagarSatelital(motivo: string) {
		if (!satelital) return;
		satelital = false;
		avisar(motivo);
	}

	function cambiarSatelital(encender: boolean) {
		if (!encender) {
			satelital = false;
			return;
		}
		if (!navigator.onLine) {
			avisar('La vista satelital necesita internet');
			return;
		}
		// La imagen solo tiene sentido con coordenadas UTM 17N (spec F9).
		const caja = dibujo && cajaDibujo(dibujo);
		if (caja) {
			if (!dibujoEnPanama(dibujo!)) {
				avisar('La vista satelital necesita coordenadas UTM 17N');
				return;
			}
		} else if (!enPanama(vista.centroEste, vista.centroNorte)) {
			// Propuesta: sin dibujo, la vista se lleva a Panamá para que la imagen tenga sentido.
			vista = { ...VISTA_PANAMA };
		}
		satelital = true;
	}

	function dibujoEnPanama(d: Dibujo) {
		const caja = cajaDibujo(d);
		return (
			!!caja &&
			enPanama((caja.minE + caja.maxE) / 2, (caja.minN + caja.maxN) / 2) &&
			enPanama(caja.minE, caja.minN) &&
			enPanama(caja.maxE, caja.maxN)
		);
	}

	async function abrirArchivo() {
		if (!confirmarReemplazo()) return;
		try {
			const elegida = await elegirParaAbrir();
			if (!elegida) selectorArchivo.click();
			else await abrirDesde(await elegida.getFile(), elegida);
		} catch (error) {
			if (!(error instanceof Cancelado)) avisar('No pude abrir el archivo');
		}
	}

	async function elegirArchivo(e: Event & { currentTarget: HTMLInputElement }) {
		const archivo = e.currentTarget.files?.[0];
		e.currentTarget.value = '';
		if (archivo) await abrirDesde(archivo, null);
	}

	/** Abre un proyecto .rstopo directamente, o muestra la vista previa de un informe de Sight. */
	async function abrirDesde(archivo: File, desde: ManijaArchivo | null) {
		try {
			const bytes = new Uint8Array(await archivo.arrayBuffer());
			const texto = decodificarInforme(bytes);
			if (archivo.name.toLowerCase().endsWith(EXTENSION) || texto.trimStart().startsWith('{')) {
				const leido = leerRstopo(texto);
				if (!cajaDibujo(leido.dibujo)) avisar('El proyecto no tiene puntos');
				ponerDibujo(leido.dibujo, leido.nombre);
				manija = desde;
				avisar(`Abrí ${leido.nombre}`);
				return;
			}
			porAbrir = { nombre: archivo.name, texto };
		} catch (error) {
			avisar(error instanceof Error ? error.message : 'No pude leer el archivo');
		}
	}

	/** Pone un dibujo recién abierto: historial limpio, sin cambios y encuadrado. */
	function ponerDibujo(nuevo: Dibujo, nombre: string) {
		dibujo = historial.reiniciar(nuevo);
		elegidos = [];
		actualizarHistorial();
		seleccion = -1;
		nombreProyecto = nombre;
		manija = null;
		sinGuardar = false;
		const caja = cajaDibujo(nuevo);
		if (caja) vista = vistaParaCaja(caja, innerWidth, innerHeight);
		if (satelital && !dibujoEnPanama(nuevo)) satelital = false;
	}

	async function guardar() {
		if (!dibujo) {
			avisar('No hay nada que guardar todavía');
			return;
		}
		try {
			manija = await guardarTexto(escribirRstopo(dibujo, nombreProyecto), nombreProyecto, manija);
			if (manija) nombreProyecto = nombreDeArchivo(manija.name);
			sinGuardar = false;
			avisar(manija ? `Guardado en ${manija.name}` : 'Descargué el proyecto');
		} catch (error) {
			if (!(error instanceof Cancelado)) avisar('No pude guardar el proyecto');
		}
	}

	function abrirInforme(informe: InformeSight) {
		const nombreInforme = porAbrir?.nombre ?? '';
		porAbrir = null;
		const nuevo = dibujoDesdeInforme(informe);
		if (!cajaDibujo(nuevo)) {
			avisar('El archivo no trae puntos');
			return;
		}
		const conSatelital = satelital;
		ponerDibujo(nuevo, nombreDeArchivo(nombreInforme));
		if (conSatelital && !satelital) {
			avisar('Apagué la vista satelital: el archivo no está en UTM 17N');
			return;
		}
		const parcelas = nuevo.recorridos.filter((r) => r.medicion).length;
		avisar(
			parcelas
				? `${parcelas} ${parcelas === 1 ? 'parcela' : 'parcelas'}. Toca una para medirla`
				: `${nuevo.puntos.length} puntos abiertos`
		);
	}

	function tocarPlano(este: number, norte: number) {
		if (herramienta === 'puntos') {
			// Propuesta: el punto tocado toma el siguiente número; se puede deshacer.
			const nombre = siguienteNombre(dibujo ?? dibujoVacio());
			const error = nuevoPunto({ nombre, este: redondear(este), norte: redondear(norte) });
			avisar(error ?? `Punto ${nombre} agregado`);
			return;
		}
		if (!dibujo) return;
		// Propuesta: tocar cerca de un punto (18 px) lo elige o lo quita, en el orden de los toques.
		const punto = puntoCercano(dibujo, este, norte, 18 / vista.escala);
		if (punto) {
			elegidos = alternar(elegidos, punto);
			seleccion = -1;
			// Propuesta: al elegir un punto con descripción, el aviso la muestra.
			const descripcion = dibujo.puntos.find((p) => p.nombre === punto)?.descripcion;
			avisar(
				descripcion && elegidos.includes(punto)
					? `Punto ${punto}: ${descripcion} · ${elegidosTexto()}`
					: elegidosTexto()
			);
			return;
		}
		if (herramienta === 'trazar') {
			avisar('Toca los puntos que quieres unir');
			return;
		}
		// Propuesta: tocar una parcela abre Medir; tocar fuera lo cierra y suelta los puntos.
		seleccion = parcelaEn(dibujo, este, norte);
		if (seleccion < 0) elegidos = [];
	}

	function elegidosTexto() {
		const n = elegidos.length;
		return n ? `${n} ${n === 1 ? 'punto elegido' : 'puntos elegidos'}` : 'Ningún punto elegido';
	}

	/** Propuesta: con recuadro, los puntos se ordenan alrededor del centro (se puede retocar). */
	function elegirEnRecuadro(c: { minE: number; maxE: number; minN: number; maxN: number }) {
		eligiendoRecuadro = false;
		if (!dibujo) return;
		const nuevos = puntosEnRecuadro(dibujo, c).filter((n) => !elegidos.includes(n));
		elegidos = ordenPerimetral(dibujo, [...elegidos, ...nuevos]);
		avisar(elegidosTexto());
	}

	function hacerTrazo(cerrado: boolean) {
		if (!dibujo) return;
		try {
			const nuevo = trazar(dibujo, elegidos, cerrado);
			cambiarDibujo(nuevo);
			elegidos = [];
			const r = nuevo.recorridos.at(-1)!;
			// Propuesta: un polígono recién trazado abre Medir.
			if (cerrado) seleccion = nuevo.recorridos.length - 1;
			avisar(`${r.nombre} trazada`);
		} catch (error) {
			avisar(error instanceof Error ? error.message : String(error));
		}
	}

	// Al tocar no hay más precisión que el milímetro.
	const redondear = (m: number) => Math.round(m * 1000) / 1000;

	/** Agrega el punto y devuelve null, o el motivo por el que no se pudo. */
	function nuevoPunto(punto: Punto): string | null {
		try {
			cambiarDibujo(agregarPunto(dibujo ?? dibujoVacio(), punto));
			return null;
		} catch (error) {
			return error instanceof Error ? error.message : String(error);
		}
	}

	function cambiarDibujo(nuevo: Dibujo | null) {
		dibujo = historial.hacer(nuevo);
		sinGuardar = true;
		actualizarHistorial();
	}

	function actualizarHistorial() {
		puedeDeshacer = historial.puedeDeshacer;
		puedeRehacer = historial.puedeRehacer;
	}

	function deshacer() {
		if (!historial.puedeDeshacer) return;
		dibujo = historial.deshacer();
		elegidos = [];
		sinGuardar = true;
		seleccion = -1;
		actualizarHistorial();
	}

	function rehacer() {
		if (!historial.puedeRehacer) return;
		dibujo = historial.rehacer();
		elegidos = [];
		sinGuardar = true;
		seleccion = -1;
		actualizarHistorial();
	}

	/** Propuesta: antes de reemplazar el dibujo, se pide confirmar si hay cambios sin guardar. */
	function confirmarReemplazo() {
		return !sinGuardar || confirm('Hay cambios sin guardar y se perderán. ¿Seguir?');
	}

	function nuevoDibujo() {
		if (!dibujo || !confirmarReemplazo()) return;
		dibujo = historial.reiniciar(null);
		elegidos = [];
		seleccion = -1;
		actualizarHistorial();
		nombreProyecto = 'Proyecto';
		manija = null;
		sinGuardar = false;
		avisar('Plano nuevo');
	}

	function atajo(e: KeyboardEvent) {
		if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest('input, textarea')) return;
		const tecla = e.key.toLowerCase();
		if (tecla === 's') guardar();
		else if (tecla === 'z' && !e.shiftKey) deshacer();
		else if (tecla === 'y' || (tecla === 'z' && e.shiftKey)) rehacer();
		else return;
		e.preventDefault();
	}

	function avisar(texto: string) {
		aviso = texto;
		clearTimeout(temporizadorAviso);
		temporizadorAviso = setTimeout(() => (aviso = ''), 2200);
	}

	function elegirModo(nuevo: Modo) {
		if (nuevo === 'avanzado') {
			avisar('El modo avanzado llega en una próxima versión');
			return;
		}
		modo = nuevo;
		guardarModo(localStorage, nuevo);
	}
</script>

<svelte:window onkeydown={atajo} />

<Plano
	bind:vista
	satelital={satelital ? proveedorSatelital : null}
	{dibujo}
	{seleccion}
	{elegidos}
	recuadro={eligiendoRecuadro}
	ontoque={tocarPlano}
	onrecuadro={elegirEnRecuadro}
	onerrorimagen={() => {
		if (!navigator.onLine) apagarSatelital('Sin internet: apagué la vista satelital');
	}}
/>

<header class="barra arriba" aria-label="Archivo e historial">
	<BotonIcono etiqueta="Menú" onclick={() => (menuAbierto = true)}>
		<Icono nombre="menu" />
	</BotonIcono>
	<span class="separador"></span>
	<BotonIcono etiqueta="Nuevo" onclick={nuevoDibujo}><Icono nombre="nuevo" /></BotonIcono>
	<BotonIcono etiqueta="Abrir" onclick={abrirArchivo}>
		<Icono nombre="abrir" />
	</BotonIcono>
	<BotonIcono etiqueta="Guardar" onclick={guardar}><Icono nombre="guardar" /></BotonIcono>
	<span class="separador"></span>
	<BotonIcono etiqueta="Deshacer" deshabilitado={!puedeDeshacer} onclick={deshacer}>
		<Icono nombre="deshacer" />
	</BotonIcono>
	<BotonIcono etiqueta="Rehacer" deshabilitado={!puedeRehacer} onclick={rehacer}>
		<Icono nombre="rehacer" />
	</BotonIcono>
</header>

<input
	bind:this={selectorArchivo}
	type="file"
	accept=".rstopo,.asc,.txt,text/plain,application/json"
	hidden
	onchange={elegirArchivo}
/>

{#if porAbrir}
	<VistaPreviaSight
		nombreArchivo={porAbrir.nombre}
		texto={porAbrir.texto}
		onabrir={abrirInforme}
		oncancelar={() => (porAbrir = null)}
	/>
{/if}

<!-- Propuesta: mientras Medir está abierto, su panel ocupa ese lugar y la barra se oculta. -->
{#if (herramienta === 'seleccionar' || herramienta === 'trazar') && !resumen}
	<div class="contextual" role="toolbar" aria-label="Opciones de selección">
		<BotonIcono
			etiqueta="Elegir con recuadro"
			activo={eligiendoRecuadro}
			onclick={() => {
				eligiendoRecuadro = !eligiendoRecuadro;
				if (eligiendoRecuadro) avisar('Arrastra para encerrar los puntos');
			}}
		>
			<Icono nombre="recuadro" />
		</BotonIcono>
		{#if herramienta === 'trazar'}
			<BotonIcono etiqueta="Trazar línea abierta" onclick={() => hacerTrazo(false)}>
				<Icono nombre="linea" />
			</BotonIcono>
			<BotonIcono etiqueta="Trazar polígono cerrado" onclick={() => hacerTrazo(true)}>
				<Icono nombre="poligono" />
			</BotonIcono>
		{/if}
		{#if elegidos.length}
			<BotonIcono etiqueta="Soltar los puntos elegidos" onclick={() => (elegidos = [])}>
				<Icono nombre="cerrar" />
			</BotonIcono>
		{/if}
	</div>
{:else if herramienta === 'puntos'}
	<div class="contextual" role="toolbar" aria-label="Opciones de Puntos">
		<BotonIcono etiqueta="Escribir coordenadas" onclick={() => (escribiendoPunto = true)}>
			<Icono nombre="teclado" />
		</BotonIcono>
	</div>
{/if}

{#if escribiendoPunto}
	<DialogoPunto
		nombre={siguienteNombre(dibujo ?? dibujoVacio())}
		este={redondear(vista.centroEste)}
		norte={redondear(vista.centroNorte)}
		onagregar={(punto) => {
			const error = nuevoPunto(punto);
			if (!error) {
				escribiendoPunto = false;
				avisar(`Punto ${punto.nombre.trim()} agregado`);
			}
			return error;
		}}
		oncancelar={() => (escribiendoPunto = false)}
	/>
{/if}

{#if haciendoPlano && dibujo}
	<DialogoPlano
		{dibujo}
		nombre={nombreProyecto}
		parcela={seleccion >= 0 ? seleccion : undefined}
		crs={dibujoEnPanama(dibujo) ? 'UTM 17N (WGS 84)' : undefined}
		oncerrar={() => (haciendoPlano = false)}
	/>
{/if}

{#if resumen}
	<PanelMedir {resumen} oncerrar={() => (seleccion = -1)} />
{/if}

<nav class="barra abajo" aria-label="Herramientas">
	{#each herramientas as h (h.id)}
		<BotonIcono
			etiqueta={h.etiqueta}
			activo={herramienta === h.id}
			onclick={() => {
				// Plano es una acción: abre la hoja sin cambiar de herramienta.
				if (h.id === 'plano') {
					if (dibujo && cajaDibujo(dibujo)) haciendoPlano = true;
					else avisar('Primero agrega o abre puntos para hacer el plano');
					return;
				}
				herramienta = h.id;
				eligiendoRecuadro = false;
				if (h.id === 'puntos') {
					seleccion = -1;
					avisar('Toca el plano para agregar un punto');
				} else if (h.id === 'trazar') {
					seleccion = -1;
					avisar(
						elegidos.length
							? `${elegidosTexto()}. Elige línea o polígono`
							: 'Toca los puntos que quieres unir'
					);
				}
			}}
		>
			<img src={asset(h.icono)} alt="" />
		</BotonIcono>
	{/each}
</nav>

{#if aviso}
	<p class="aviso" role="status">{aviso}</p>
{/if}

{#if menuAbierto}
	<button type="button" class="velo" aria-label="Cerrar menú" onclick={() => (menuAbierto = false)}
	></button>
{/if}
<aside class="lateral" class:abierto={menuAbierto} aria-label="Menú" inert={!menuAbierto}>
	<div class="cabeza">
		<img src={asset('icons/rs-topografia.svg')} alt="" width="36" height="36" />
		<strong>RS Topografía</strong>
		<BotonIcono etiqueta="Cerrar menú" onclick={() => (menuAbierto = false)}>
			<Icono nombre="cerrar" />
		</BotonIcono>
	</div>

	<fieldset class="modo">
		<legend>Modo</legend>
		<label>
			<input
				type="radio"
				name="modo"
				checked={modo === 'simple'}
				onchange={() => elegirModo('simple')}
			/>
			Simple
		</label>
		<label>
			<input
				type="radio"
				name="modo"
				checked={modo === 'avanzado'}
				onchange={(e) => {
					elegirModo('avanzado');
					(e.currentTarget as HTMLInputElement).checked = modo === 'avanzado';
				}}
			/>
			Avanzado
		</label>
	</fieldset>

	<label class="interruptor" class:deshabilitado={!proveedorSatelital}>
		<input
			type="checkbox"
			role="switch"
			checked={satelital}
			disabled={!proveedorSatelital}
			onchange={(e) => {
				cambiarSatelital(e.currentTarget.checked);
				e.currentTarget.checked = satelital;
			}}
		/>
		<span>
			Vista satelital
			{#if !proveedorSatelital}<small>Todavía no está configurada</small>{/if}
		</span>
	</label>

	<button
		type="button"
		class="enlace"
		onclick={() => {
			menuAbierto = false;
			acercaDe.showModal();
		}}
	>
		Acerca de
	</button>
	<p class="nota">Funciona sin cuenta y sin conexión. Tu trabajo se queda en tu dispositivo.</p>
</aside>

<dialog bind:this={acercaDe} class="dialogo" aria-labelledby="titulo-acerca">
	<h2 id="titulo-acerca">Acerca de RS Topografía</h2>
	<p>
		App libre para hacer topografía desde el celular. Nace del complemento de FreeCAD
		<a href="https://github.com/Ricky06202/freecad-topografia" target="_blank" rel="noopener">
			freecad-topografia
		</a>.
	</p>
	<p class="advertencia">
		<strong>Planos no certificados.</strong> Los datos de origen, las unidades y los requisitos locales
		los verifica un profesional en cada entrega.
	</p>
	<p>
		Código abierto con licencia
		<a href="https://github.com/rsanjur-dev/rs-topografia" target="_blank" rel="noopener">
			GPL-3.0-or-later
		</a>.
	</p>
	<form method="dialog"><button class="principal">Cerrar</button></form>
</dialog>

<style>
	.barra {
		position: fixed;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 2px;
		padding: 4px;
		border: 1px solid var(--borde);
		border-radius: 16px;
		background: var(--panel);
		box-shadow: var(--sombra);
		backdrop-filter: blur(8px);
		max-width: calc(100vw - 16px);
	}

	.arriba {
		top: calc(env(safe-area-inset-top) + 8px);
	}

	.abajo {
		bottom: calc(env(safe-area-inset-bottom) + 12px);
		gap: 6px;
		padding: 6px;
	}

	.contextual {
		position: fixed;
		right: 12px;
		bottom: calc(env(safe-area-inset-bottom) + 84px);
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 4px;
		border: 1px solid var(--borde);
		border-radius: 14px;
		background: var(--panel);
		box-shadow: var(--sombra);
		backdrop-filter: blur(8px);
	}

	.separador {
		width: 1px;
		height: 24px;
		margin: 0 2px;
		background: var(--borde);
	}

	/* En pantallas de 320 px los 6 iconos y 2 separadores caben justos. */
	@media (max-width: 359px) {
		.arriba :global(.boton) {
			width: 40px;
		}
		.separador {
			margin: 0;
		}
	}

	.aviso {
		position: fixed;
		left: 50%;
		bottom: calc(env(safe-area-inset-bottom) + 84px);
		transform: translateX(-50%);
		margin: 0;
		padding: 8px 14px;
		border-radius: 10px;
		background: var(--tinta);
		color: white;
		font-size: 14px;
		text-align: center;
		width: max-content;
		max-width: calc(100vw - 32px);
	}

	.velo {
		position: fixed;
		inset: 0;
		border: 0;
		background: rgb(23 48 43 / 0.3);
	}

	.lateral {
		position: fixed;
		top: 0;
		bottom: 0;
		left: 0;
		width: min(300px, 86vw);
		padding: calc(env(safe-area-inset-top) + 12px) 16px 16px;
		background: white;
		box-shadow: var(--sombra);
		transform: translateX(-105%);
		transition: transform 0.2s ease;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.lateral.abierto {
		transform: none;
	}

	.cabeza {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.cabeza strong {
		flex: 1;
	}

	.modo {
		display: flex;
		gap: 16px;
		border: 1px solid var(--borde);
		border-radius: 12px;
		padding: 8px 12px 12px;
	}

	.modo label {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 32px;
	}

	.interruptor {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		padding: 0 12px;
		border: 1px solid var(--borde);
		border-radius: 12px;
		cursor: pointer;
	}

	.interruptor input {
		width: 20px;
		height: 20px;
		accent-color: var(--marca);
	}

	.interruptor span {
		display: flex;
		flex-direction: column;
	}

	.interruptor small {
		color: var(--tinta-suave);
		font-size: 13px;
	}

	.interruptor.deshabilitado {
		cursor: default;
		color: var(--tinta-suave);
	}

	.enlace {
		text-align: left;
		padding: 10px 12px;
		border: 0;
		border-radius: 10px;
		background: var(--suave);
		color: var(--tinta);
		font: inherit;
		cursor: pointer;
	}

	.nota {
		margin: auto 0 0;
		color: var(--tinta-suave);
		font-size: 14px;
	}

	.dialogo {
		width: min(440px, calc(100vw - 32px));
		border: 0;
		border-radius: 16px;
		padding: 20px;
		box-shadow: var(--sombra);
		color: var(--tinta);
	}

	.dialogo::backdrop {
		background: rgb(23 48 43 / 0.35);
	}

	.dialogo h2 {
		margin-top: 0;
		font-size: 20px;
	}

	.dialogo a {
		color: var(--marca);
	}

	.advertencia {
		padding: 10px 12px;
		border-radius: 10px;
		background: #fff6e0;
	}

	.principal {
		width: 100%;
		min-height: 44px;
		border: 0;
		border-radius: 12px;
		background: var(--marca);
		color: white;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
</style>
