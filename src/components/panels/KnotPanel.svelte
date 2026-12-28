<script lang="ts">
	import ParameterClass from '../parameters/ParameterClass.svelte';
	import ParameterPanel from '../parameters/ParameterPanel.svelte';
	import RangedParameter from '../parameters/RangedParameter.svelte';

	let {aspectRatio = $bindable(), tubeRadius = $bindable(), format}: {
		aspectRatio: number;
		tubeRadius: number;
		format: (x: number)=>string;
	} = $props();

	const twoWithEpsilon = 2 + 1e-15;

	$effect(() => {
		const minRadius = twoWithEpsilon / aspectRatio;
		if (tubeRadius < minRadius) {
			tubeRadius = minRadius;
		}
	});

	$effect(() => {
		const minAspect = twoWithEpsilon / tubeRadius;
		if (aspectRatio < minAspect) {
			aspectRatio = minAspect;
		}
	});
</script>

<ParameterPanel name="Knot Geometry Generator">
	<ParameterClass name="Shape Parameters">
		<RangedParameter
			name="Aspect Ratio"
			scale="linear"
			bind:value={aspectRatio}
			sliderStep={0.01}
			ranges={{ sliderMin: 5, sliderMax: 10, inputMin: 5, inputMax: 100 }}
			formatter={format}
		>
			The knot can expand in to a rectangle, width is length of knot core cure, height is tube perimeter.<br />
			Aspect Ratio is the ratio of width to height.
		</RangedParameter>
		<RangedParameter
			name="Tube Radius"
			scale="linear"
			bind:value={tubeRadius}
			sliderStep={0.01}
			ranges={{ sliderMin: 0, sliderMax: 0.5, inputMin: 0, inputMax: 0.5 }}
			formatter={format}
		>
			Radius of tube cross section.
		</RangedParameter>
	</ParameterClass>
</ParameterPanel>
