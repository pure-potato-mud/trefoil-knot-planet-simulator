<script lang="ts">
	import ShapePanel from './panels/ShapePanel.svelte';
	import OrbitPanel from './panels/OrbitPanel.svelte';
	import LightMapPanel from './panels/LightMapPanel.svelte';
	import ShapeScene from './scenes/ShapeScene.svelte';
	import OrbitScene from './scenes/OrbitScene.svelte';
	import LightMapScene from './scenes/LightMapScene.svelte';
	import type { WorkbenchTag } from '../../lib/type';
	import { T, Canvas } from '@threlte/core';
	import { OrbitControls } from '@threlte/extras';

	import { KnotWorkbench } from './knot.svelte';
	import { OrbitWorkbench } from './orbit.svelte';
	import { LightMapWorkbench } from './light-map.svelte';

	interface Props {
		currentBench: WorkbenchTag;
	}
	const { currentBench }: Props = $props();

	const knot = new KnotWorkbench();
	const orbit = new OrbitWorkbench();
	const lightMap = new LightMapWorkbench(knot, orbit);
</script>

<aside class="side-panel">
	{#if currentBench === 'shape'}
		<ShapePanel
			disabled={lightMap.isComputing}
			bind:aspectRatio={knot.aspectRatio}
			bind:tubeRadius={knot.tubeRadius}
		/>
	{:else if currentBench === 'orbit'}
		<OrbitPanel
			disabled={lightMap.isComputing}
			bind:ascendingNode={orbit.ascendingNode}
			bind:inclination={orbit.inclination}
			bind:periapsis={orbit.periapsis}
			bind:eccentricity={orbit.eccentricity}
			bind:azimuth={orbit.azimuth}
			bind:tilt={orbit.tilt}
		/>
	{:else if currentBench === 'light-map'}
		<LightMapPanel
			disabled={lightMap.isComputing}
			hideTextureViewPanel={lightMap.lut ? true : false}
			bind:timeIndex={lightMap.timeIndex}
			bind:knotSampleAmount={lightMap.knotSampleAmount}
			bind:tubeSampleAmount={lightMap.tubeSampleAmount}
			bind:revolutionSampleAmount={lightMap.revolutionSampleAmount}
			bind:rotationSampleAmount={lightMap.rotationSampleAmount}
			onCalculate={lightMap.calculate}
		/>
	{/if}
</aside>

<section class="model-viewport">
	<Canvas>
		<T.PerspectiveCamera makeDefault up={[0, 0, 1]} position={[2.5, 2.5, 2]} fov={60}>
			<T.DirectionalLight position={[-1, 2, -1]} intensity={2} />
			<OrbitControls
				enableRotate
				enableZoom
				enablePan={false}
				enableDamping
				dampingFactor={0.05}
				minDistance={2}
				maxDistance={30}
			/>
		</T.PerspectiveCamera>

		<T.Group visible={currentBench === 'shape'}>
			<ShapeScene
				knotGeometry={knot.geometry}
				onready={(fn: () => void) => (knot.sceneTrigger = fn)}
			/>
		</T.Group>
		<T.Group visible={currentBench === 'orbit'}>
			<OrbitScene
				orbitGeometry={orbit.geometry}
				onready={(fn: () => void) => (orbit.sceneTrigger = fn)}
			/>
		</T.Group>
		<T.Group visible={currentBench === 'light-map'}>
			<LightMapScene knotGeometry={knot.geometry} lightMapTexture={lightMap.texture} />
		</T.Group>
	</Canvas>
</section>

<style>
	.side-panel {
		width: 35%;
		overflow-y: auto;
		border-right: 1px solid #444;
	}
	.model-viewport {
		flex: 1;
		min-width: 0;
		min-height: 0;
	}
</style>
