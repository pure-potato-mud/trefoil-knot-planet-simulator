<script lang="ts">
	import ParameterClass from '../parameters/ParameterClass.svelte';
	import ParameterPanel from '../parameters/ParameterPanel.svelte';
	import RangedParameter from '../parameters/RangedParameter.svelte';

	let {
		aspectRatio = $bindable(),
		tubeRadius = $bindable(),
		onReset,
		format,
		formatGrouping
	}: {
		aspectRatio: number;
		tubeRadius: number;
		onReset: ()=>void;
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

<ParameterPanel name="Knot Geometry Generator" {onReset}>
	<ParameterClass name="Shape Parameters">
		<RangedParameter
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
		<RangedParameter
			name="Knot Sample Amount"
			scale="linear-integer"
			value={2}
			ranges={{ sliderMin: 2, sliderMax: 1000, inputMin: 2, inputMax: 10000 }}
			formatter={formatGrouping}
		></RangedParameter>
		<RangedParameter
			name="Tube Sample Amount"
			scale="linear-integer"
			value={2}
			ranges={{ sliderMin: 2, sliderMax: 1000, inputMin: 2, inputMax: 10000 }}
			formatter={formatGrouping}
		></RangedParameter>
	</ParameterClass>
</ParameterPanel>
