<script lang="ts">
	import ParameterClass from '../parameters/ParameterClass.svelte';
	import ParameterPanel from '../parameters/ParameterPanel.svelte';
	import RangedParameter from '../parameters/RangedParameter.svelte';

	let {
		disabled,
		aspectRatio = $bindable(),
		tubeRadius = $bindable(),
		tAmount = $bindable(),
		uAmount = $bindable(),
		onReset,
		onCalculate,
		format,
		formatGrouping
	}: {
		disabled: boolean;
		aspectRatio: number;
		tubeRadius: number;
		tAmount: number;
		uAmount: number;
		onReset: () => void;
		onCalculate: () => void;
		format: (x: number) => string;
		formatGrouping: (x: number) => string;
	} = $props();

	const twoWithEpsilon = 2 + 1e-15;

	function updateAspectRatio(next: number) {
		aspectRatio = next;

		const minRadius = twoWithEpsilon / next;
		if (tubeRadius < minRadius) {
			tubeRadius = minRadius;
		}
	}

	function updateTubeRadius(next: number) {
		tubeRadius = next;

		const minAspect = twoWithEpsilon / next;
		if (aspectRatio < minAspect) {
			aspectRatio = minAspect;
		}
	}
</script>

<ParameterPanel resetDisabled={disabled} name="Knot Geometry Generator" {onReset}>
	<ParameterClass name="Shape Parameters">
		<RangedParameter
			{disabled}
			name="Aspect Ratio"
			scale="linear"
			bind:value={aspectRatio}
			sliderStep={0.01}
			ranges={{ sliderMin: 5, sliderMax: 10, inputMin: 5, inputMax: 3000 }}
			formatter={format}
			onValueChange={updateAspectRatio}
		>
			The knot can expand in to a rectangle, width is length of knot core cure, height is tube
			perimeter.<br />
			Aspect Ratio is the ratio of width to height.
		</RangedParameter>
		<RangedParameter
			{disabled}
			name="Tube Radius"
			scale="linear"
			bind:value={tubeRadius}
			sliderStep={0.01}
			ranges={{
				sliderMin: 0.2,
				sliderMax: 0.4,
				inputMin: 0.001,
				inputMax: 2000
			}}
			formatter={format}
			onValueChange={updateTubeRadius}
		>
			Radius of tube cross section.
		</RangedParameter>
	</ParameterClass>
	<ParameterClass name="Sampling Parameters">
		<span>
			<b>Notice</b>: these sample amount parameters are NOT for preview, the sample parameters of
			preview model CANNOT change at here.	
		</span>
		<RangedParameter
			{disabled}
			name="Knot Sample Amount"
			scale="linear-integer"
			bind:value={tAmount}
			ranges={{ sliderMin: 2, sliderMax: 1000, inputMin: 2, inputMax: 5000 }}
			formatter={formatGrouping}
		></RangedParameter>
		<RangedParameter
			{disabled}
			name="Tube Sample Amount"
			scale="linear-integer"
			bind:value={uAmount}
			ranges={{ sliderMin: 2, sliderMax: 1000, inputMin: 2, inputMax: 5000 }}
			formatter={formatGrouping}
		></RangedParameter>
		<div class="flex-row">
			<span class="flex-1 text-primary text-align-center">
				<b>
					Total Sample Amount: {formatGrouping(tAmount * uAmount)}
				</b>
			</span>
			<button {disabled} type="button" class="style-2" onclick={onCalculate}>
				Calculate Samples
			</button>
		</div>
	</ParameterClass>
</ParameterPanel>

<style>
	span {
		padding: 2px;
	}
</style>
