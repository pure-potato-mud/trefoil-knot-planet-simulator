<script lang="ts">
	import ParameterPanel from '../../parameter/ParameterPanel.svelte';
	import RangedParameter from '../../parameter/RangedParameter.svelte';

	interface Props {
		disabled: boolean;
		ascendingNode: number;
		inclination: number;
		periapsis: number;
		eccentricity: number;
		azimuth: number;
		tilt: number;
	}

	let {
		disabled,
		ascendingNode = $bindable(),
		inclination = $bindable(),
		periapsis = $bindable(),
		eccentricity = $bindable(),
		azimuth = $bindable(),
		tilt = $bindable()
	}: Props = $props();
</script>

<ParameterPanel name="Orbit Parameters">
	<RangedParameter
		{disabled}
		name="Ascending Node"
		scale="linear"
		min={0}
		max={360}
		step={1}
		bind:value={ascendingNode}
	/>
	<RangedParameter
		{disabled}
		name="Inclination"
		scale="linear"
		min={0}
		max={360}
		step={1}
		bind:value={inclination}
	/>
	<RangedParameter
		{disabled}
		name="Periapsis"
		scale="linear"
		min={0}
		max={360}
		step={1}
		bind:value={periapsis}
	/>
	<RangedParameter
		{disabled}
		name="Eccentricity"
		scale="custom"
		min={0}
		max={2}
		step={0.01}
		bind:value={eccentricity}
		fromSliderValue={(x: number) => 1 - Math.pow(10, -x)}
		toSliderValue={(x: number) => -Math.log10(1 - x)}
	/>
</ParameterPanel>
<ParameterPanel name="Spin Axis Parameters">
	<RangedParameter
		{disabled}
		name="Azimuth"
		scale="linear"
		min={0}
		max={360}
		step={1}
		bind:value={azimuth}
	/>
	<RangedParameter
		{disabled}
		name="Tilt"
		scale="linear"
		min={0}
		max={360}
		step={1}
		bind:value={tilt}
	/>
</ParameterPanel>
