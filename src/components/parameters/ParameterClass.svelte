<script lang="ts">
	import type { Snippet } from 'svelte';

	const { name, children }: { name: string; children?: Snippet } = $props();
</script>

<section>
	<h3>{name}</h3>
	<div>
		{@render children?.()}
	</div>
</section>

<style>
	section {
		padding: 6px;
	}

	div {
		padding: 2px 5px;
	}
</style>
