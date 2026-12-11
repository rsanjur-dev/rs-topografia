<script lang="ts">
	import '../app.css';

	let { children } = $props();
</script>

<svelte:head>
	<title>RS Topografía</title>
</svelte:head>

{@render children()}
