<script lang="ts">
	import { fade } from 'svelte/transition';

	const {
		isNavExpanded,
		shortLabel,
		longLabel
	}: {
		isNavExpanded: boolean;
		shortLabel: string;
		longLabel: string;
	} = $props();
</script>

<button type="button" class="style-1 expandable" class:expanded={isNavExpanded}>
	{shortLabel}
	{#if isNavExpanded}
		<span in:fade={{ delay: 150, duration: 150 }} out:fade={{ duration: 100 }}>
			{longLabel}
		</span>
	{/if}
</button>

<style>
	button {
		text-align: left;
		height: 36px;
		padding: 6.5px 0 2px 12.5px;
		width: 36px;
		transition:
			var(--btn-1-transition),
			width 0.15s ease 0.1s;
		display: flex;
		overflow: hidden;
		white-space: nowrap;
	}

	button.expanded {
		width: 144px;
		transition:
			var(--btn-1-transition),
			width 0.2s ease;
	}

	span {
		color: inherit;
		padding: 0 5px;
	}
</style>
