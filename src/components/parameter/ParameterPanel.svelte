<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		name: string;
		children?: Snippet;
	}
	let { name, children }: Props = $props();
</script>

<section class="panel">
	<h2>{name}</h2>
	{@render children?.()}
</section>

<style>
	.panel {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding: 16px;
	}
</style>
