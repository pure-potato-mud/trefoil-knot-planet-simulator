<script lang="ts">
	import { Canvas } from '@threlte/core';

	import ParameterPanel from './components/parameter/ParameterPanel.svelte';
	import RangedParameter from './components/parameter/RangedParameter.svelte';
	import Scene from './components/viewport/Scene.svelte';

	let aspectRatio = $state<number>(9.098504293);
	let tubeRadius = $state<number>(0.25);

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

<main class="app">
	<header class="toolbar">
		<h1>Tube Generator</h1>
	</header>

	<div class="workspace">
		<aside class="sidebar">
			<ParameterPanel name="Shape Parameters">
				<RangedParameter
					name="aspect ratio"
					scale="logarithmic"
					min={0.698970004336}
					max={1.69897000434}
					step={0.01}
					bind:value={aspectRatio}
				/>
				<RangedParameter
					name="tube radius"
					scale="linear"
					min={0.04}
					max={0.5}
					step={0.01}
					bind:value={tubeRadius}
				/>
			</ParameterPanel>
		</aside>

		<section class="model-viewport">
			<Canvas>
				<Scene {aspectRatio} {tubeRadius} />
			</Canvas>
		</section>
	</div>
</main>

<style>
	.app {
		width: 100%;
		height: 100vh;
		display: flex;
		flex-direction: column;
	}

	.toolbar {
		padding: 12px 20px;
		border-bottom: 1px solid #444;
	}

	.workspace {
		flex: 1;
		min-height: 0;
		display: flex;
	}

	.sidebar {
		width: 36%;
		overflow-y: auto;
		border-right: 1px solid #444;
	}

	.model-viewport {
		flex: 1;
		min-width: 0;
		min-height: 0;
	}
</style>
