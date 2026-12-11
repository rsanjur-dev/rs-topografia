<script lang="ts">
	import { page } from '$app/state';
</script>

<main class="error">
	<h1>Algo falló</h1>
	<p>{page.status}: {page.error?.message}</p>
	<button type="button" onclick={() => location.reload()}>Volver a intentar</button>
</main>

<style>
	.error {
		padding: 24px;
		max-width: 480px;
	}

	button {
		min-height: 44px;
		padding: 0 16px;
		border: 0;
		border-radius: 12px;
		background: var(--marca);
		color: white;
		font: inherit;
	}
</style>
