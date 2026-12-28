<script lang="ts">
	import type { Snippet } from 'svelte';

	const { name, children }: { name: string; children?: Snippet } = $props();
</script>

<section>
	<h3>{name}</h3>
	{@render children?.()}
</section>

<style>
	section {
		padding: 6px;
	}
</style>
