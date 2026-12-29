<script lang="ts">
	import { type Snippet } from 'svelte';

	const {
		label,
		children
	}: {
		label: {
			name: string;
			children?: Snippet;
		};
		children?: Snippet;
	} = $props();

	const { name, children: description } = $derived(label);

	let isDetailExpanded = $state(false);
</script>

<div class="param-explain top-border" class:expanded={isDetailExpanded}>
	<b>{name}</b><br />
	{@render description?.()}
</div>
<div class="param-header flex-row">
	<button
		type="button"
		class="style-1 font-mono"
		onclick={() => (isDetailExpanded = !isDetailExpanded)}
	>
		(i)
	</button>
	<span class="text-align-bottom">{name}</span>
	{@render children?.()}
</div>

<style>
	div.param-explain {
		height: 0;
		padding-top: 0;
		overflow-y: scroll;
		transition:
			padding-top 0.2s ease,
			height 0.2s ease;
	}

	div.param-explain.expanded {
		height: 108px;
		padding-top: 4px;
	}

	button {
		width: 24px;
		height: 24px;
		padding: 0 0 1px 0;
		font-size: 8pt;
	}

	span {
		width: 162px;
		padding: 0 8px;
		font-size: 12pt;
	}
</style>
