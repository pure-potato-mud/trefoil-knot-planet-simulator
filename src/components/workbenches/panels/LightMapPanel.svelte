<script lang="ts">
	import ParameterPanel from '../../parameter/ParameterPanel.svelte';
	import RangedParameter from '../../parameter/RangedParameter.svelte';

	interface Props {
		disabled: boolean;
		hideTextureViewPanel: boolean;
		onCalculate: () => void;
		timeIndex: number;
		knotSampleAmount: number;
		tubeSampleAmount: number;
		revolutionSampleAmount: number;
		rotationSampleAmount: number;
	}

	let {
		disabled,
		hideTextureViewPanel,
		onCalculate,
		timeIndex = $bindable(),
		knotSampleAmount = $bindable(),
		tubeSampleAmount = $bindable(),
		revolutionSampleAmount = $bindable(),
		rotationSampleAmount = $bindable()
	}: Props = $props();

	const formatter = Intl.NumberFormat('en-US');
</script>

{#if hideTextureViewPanel && !disabled}
	<ParameterPanel name="">
		<RangedParameter
			name="time index"
			scale="linear"
			valuetype="integer"
			min={0}
			max={revolutionSampleAmount * rotationSampleAmount - 1}
			step={1}
			bind:value={timeIndex}
		/>
	</ParameterPanel>
{/if}

<ParameterPanel name="Sample Amount Parameters">
	<RangedParameter
		{disabled}
		name="knot"
		scale="linear"
		valuetype="integer"
		min={3}
		max={1000}
		step={1}
		bind:value={knotSampleAmount}
	/>
	<RangedParameter
		{disabled}
		name="tube"
		scale="linear"
		valuetype="integer"
		min={3}
		max={1000}
		step={1}
		bind:value={tubeSampleAmount}
	/>
	<RangedParameter
		{disabled}
		name="revolution"
		scale="linear"
		valuetype="integer"
		min={1}
		max={1000}
		step={1}
		bind:value={revolutionSampleAmount}
	/>
	<RangedParameter
		{disabled}
		name="rotation"
		scale="linear"
		valuetype="integer"
		min={1}
		max={1000}
		step={1}
		bind:value={rotationSampleAmount}
	/>
</ParameterPanel>
<section>
	<span>
		Total {formatter.format(
			knotSampleAmount * tubeSampleAmount * revolutionSampleAmount * rotationSampleAmount
		)} samples. Sure to continue?
	</span>
	<button
		{disabled}
		onclick={() => {
			try {
				onCalculate();
			} catch (error) {
				console.error('got an error', error);
			}
		}}
	>
		Sure, calculate continues
	</button>
</section>
