<script lang="ts">
	import type { Snippet } from 'svelte';
	
	const { name, children }: { name: string; children?: Snippet } = $props();
</script>

<section>
	<div class="flex-row">
		<h2 class="flex-1">{name}</h2>
		<button type="button" class="style-2">reset</button>
	</div>
	{@render children?.()}
</section>

<style>
	section {
		padding: 15px 12px;
	}
</style>
