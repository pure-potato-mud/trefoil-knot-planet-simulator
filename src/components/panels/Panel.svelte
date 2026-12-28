<script lang="ts">
	import ParameterClass from '../parameters/ParameterClass.svelte';
	import ParameterPanel from '../parameters/ParameterPanel.svelte';
	import RangedParameter from '../parameters/RangedParameter.svelte';
	import SwitcherParameter from '../parameters/SwitcherParameter.svelte';
	import Viewport2d from '../Viewport2d.svelte';

	let linear = $state(5);
	let linearInteger = $state(0);
	let logarithmic = $state(1);
	let custom = $state(0);
	let isFirstElement = $state(true);

	const formatter = Intl.NumberFormat(undefined, {
		maximumFractionDigits: 9,
		useGrouping: false
	});

	function fn(x: number): string {
		return formatter.format(x);
	}
</script>

<Viewport2d />
<Viewport2d />
<ParameterPanel name="Parameter Panel">
	<ParameterClass name="Some classes A">
		<SwitcherParameter name="switch" {isFirstElement} valueList={['apple', 'banana']} />
		<RangedParameter
			name="linear"
			scale="linear"
			bind:value={linear}
			sliderStep={0.1}
			ranges={{ sliderMin: 0, sliderMax: 10, inputMin: -0.5, inputMax: 10.5 }}
			formatter={fn}
		>
			this is description
		</RangedParameter>
		<RangedParameter
			name="linear-integer"
			scale="linear-integer"
			bind:value={linearInteger}
			ranges={{ sliderMin: 0, sliderMax: 1, inputMin: -10, inputMax: 11 }}
			formatter={fn}
		/>
	</ParameterClass>
	<ParameterClass name="Some classes B">
		<RangedParameter
			name="logarithmic"
			scale="logarithmic"
			bind:value={logarithmic}
			sliderStep={0.05}
			ranges={{ sliderMin: 0, sliderMax: 1, inputMin: -1, inputMax: 1 }}
			formatter={fn}
		/>
		<RangedParameter
			name="custom"
			scale="custom"
			bind:value={custom}
			sliderStep={0.05}
			ranges={{ sliderMin: 1, sliderMax: 1.8, inputMin: 0, inputMax: 2 }}
			formatter={fn}
			fromSliderValue={(x: number) => x * x}
			toSliderValue={(x: number) => Math.sqrt(x)}
		/>
	</ParameterClass>
</ParameterPanel>
