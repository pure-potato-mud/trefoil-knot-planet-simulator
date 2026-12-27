<script lang="ts">
	import ParameterPanel from '../../parameter/ParameterPanel.svelte';
	import RangedParameter from '../../parameter/RangedParameter.svelte';

	interface Props {
		disabled: boolean;
		aspectRatio: number;
		tubeRadius: number;
	}

	let { disabled, aspectRatio = $bindable(), tubeRadius = $bindable() }: Props = $props();

	$effect(() => {
		const minRadius = (2 + 1e-15) / aspectRatio;
		if (tubeRadius < minRadius) {
			tubeRadius = minRadius;
		}
	});

	$effect(() => {
		const minAspect = (2 + 1e-15) / tubeRadius;
		if (aspectRatio < minAspect) {
			aspectRatio = minAspect;
		}
	});
</script>

<ParameterPanel name="Shape Parameters">
	<RangedParameter
		{disabled}
		name="aspect ratio"
		scale="logarithmic"
		min={0.698970004336}
		max={1.69897000434}
		step={0.01}
		bind:value={
			() => aspectRatio,
			(next) => {
				aspectRatio = next;
				tubeRadius = Math.max(tubeRadius, (2 + 1e-15) / next);
			}
		}
	/>
	<RangedParameter
		{disabled}
		name="tube radius"
		scale="linear"
		min={0.04}
		max={0.5}
		step={0.01}
		bind:value={
			() => tubeRadius,
			(next) => {
				tubeRadius = next;
				aspectRatio = Math.max(aspectRatio, (2 + 1e-15) / next);
			}
		}
	/>
</ParameterPanel>
