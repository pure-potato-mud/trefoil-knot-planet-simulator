<script lang="ts">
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
	<span class="expandable" class:expanded={isNavExpanded}>{longLabel}</span>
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
		opacity: 0;
		transition: opacity 0.1s ease;
	}

	span.expanded {
		opacity: 1;
		transition: opacity 0.15s ease 0.15s;
	}
</style>
