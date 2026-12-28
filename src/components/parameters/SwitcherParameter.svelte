<script lang="ts">
	import type { Snippet } from 'svelte';
	import ParameterName from './ParameterName.svelte';

	let {
		name,
		children,
		isFirstElement = $bindable(),
		valueList
	}: {
		name: string;
		children?: Snippet;
		isFirstElement: boolean;
		valueList: [string, string];
	} = $props();
</script>

{#snippet switcherHeader()}
	<span>
		allowed value: <code>{valueList[0]}</code>, <code>{valueList[1]}</code>
	</span>
	{@render children?.()}
{/snippet}

<div class="switch-parameter-box flex-column">
	<ParameterName label={{ name, children: switcherHeader }}>
		<label class="flex-1 flex-row">
			<span class="flex-1 font-mono text-align-bottom">
				{isFirstElement ? valueList[0] : valueList[1]}
			</span>
			<button type="button" class="style-2" onclick={() => (isFirstElement = !isFirstElement)}>
				switch
			</button>
		</label>
	</ParameterName>
</div>
