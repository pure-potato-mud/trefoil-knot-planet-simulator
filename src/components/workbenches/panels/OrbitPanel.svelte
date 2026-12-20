<script lang="ts">
	import ParameterPanel from '../../parameter/ParameterPanel.svelte';
</script>

<section class="texture-viewport"></section>
<ParameterPanel name="Orbit Parameters"></ParameterPanel>
<ParameterPanel name="Bake Parameters"></ParameterPanel>

<style>
	.texture-viewport {
		height: 50%;
		border-bottom: 1px solid #444;
	}
</style>
