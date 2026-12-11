<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { dibujoDePrueba, type MotorPlano } from '#lib/plano/motor/motor';

	// Banco de pruebas del motor del plano (#5). No es parte de la app.
	let contenedor: HTMLDivElement;
	let motor: MotorPlano | undefined;
	let lineas = $state<string[]>([]);
	let ocupado = $state(true);

	const ahora = () => performance.now();
	const anotar = (t: string) => (lineas = [...lineas, t]);

	onMount(async () => {
		const t0 = ahora();
		try {
			const { crearMotorMlightcad } = await import('#lib/plano/motor/mlightcad');
			motor = await crearMotorMlightcad(contenedor);
			anotar(`Motor listo: ${Math.round(ahora() - t0)} ms`);
			const nav = navigator as Navigator & { deviceMemory?: number };
			anotar(
				`Equipo: ${nav.hardwareConcurrency ?? '?'} núcleos, ${nav.deviceMemory ?? '?'} GB, ${innerWidth}×${innerHeight} px, ${nav.userAgent}`
			);
		} catch (e) {
			anotar(`Error al iniciar: ${e instanceof Error ? e.message : String(e)}`);
		}
		ocupado = false;
	});

	onDestroy(() => {
		void motor?.destruir();
	});

	function esperarCuadros(n: number) {
		return new Promise<void>((listo) => {
			let k = 0;
			const paso = () => (++k >= n ? listo() : requestAnimationFrame(paso));
			requestAnimationFrame(paso);
		});
	}

	async function probar(parcelas: number) {
		if (!motor) return;
		ocupado = true;
		const dibujo = dibujoDePrueba(parcelas);
		const t0 = ahora();
		motor.dibujar(dibujo);
		await esperarCuadros(2);
		const tDibujo = ahora() - t0;

		// Fluidez: 60 pasos de zoom seguidos, contando cuadros por segundo.
		const t1 = ahora();
		let cuadros = 0;
		let peor = 0;
		let previo = t1;
		for (let i = 0; i < 60; i++) {
			motor.acercar(i < 30 ? 1.05 : 1 / 1.05);
			await esperarCuadros(1);
			const t = ahora();
			peor = Math.max(peor, t - previo);
			previo = t;
			cuadros++;
		}
		const fps = (cuadros * 1000) / (ahora() - t1);
		anotar(
			`${parcelas} parcelas (${dibujo.puntos.length} puntos): dibujo ${Math.round(tDibujo)} ms, zoom ${fps.toFixed(0)} cuadros/s, peor cuadro ${Math.round(peor)} ms`
		);
		ocupado = false;
	}
</script>

<svelte:head><title>Laboratorio del plano · RS Topografía</title></svelte:head>

<div class="lienzo" bind:this={contenedor}></div>
<div class="panel">
	<div class="botones">
		{#each [100, 1000, 5000] as n (n)}
			<button disabled={ocupado} onclick={() => probar(n)}>{n}</button>
		{/each}
	</div>
	<ol>
		{#each lineas as l, i (i)}<li>{l}</li>{/each}
	</ol>
</div>

<style>
	.lienzo {
		position: fixed;
		inset: 0;
	}
	.panel {
		position: fixed;
		inset: auto 0 0 0;
		padding: 8px;
		background: rgb(255 255 255 / 0.9);
		font: 13px system-ui;
		max-height: 45vh;
		overflow: auto;
	}
	.botones {
		display: flex;
		gap: 8px;
	}
	button {
		min-width: 64px;
		min-height: 40px;
	}
</style>
