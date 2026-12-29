<script lang="ts">
	import type { Snippet } from 'svelte';

	const { name, children, onReset }: { name: string; children?: Snippet, onReset:()=>void } = $props();
</script>

<section>
	<div class="flex-row">
		<h2 class="flex-1">{name}</h2>
		<button type="button" class="style-2" onclick={onReset}>reset</button>
	</div>
	{@render children?.()}
</section>

<style>
	section {
		padding: 15px 12px;
	}
</style>
