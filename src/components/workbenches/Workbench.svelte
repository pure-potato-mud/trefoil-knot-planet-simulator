<script lang="ts">
	import ShapePanel from './panels/ShapePanel.svelte';
	import OrbitPanel from './panels/OrbitPanel.svelte';
	import ShapeScene from './scenes/ShapeScene.svelte';
	import OrbitScene from './scenes/OrbitScene.svelte';
	import type { WorkbenchTag } from '../../lib/type';

	import { T, Canvas } from '@threlte/core';
	import { OrbitControls } from '@threlte/extras';

	import { BufferAttribute, BufferGeometry } from 'three';

	import {
		Shape,
		SampleAmounts,
		type SampleConfig,
		type Range,
		createKnotCalculationData,
		calculateGeometrySamples,
		calculateSurfaceNormal
	} from '../../lib/knot-generator';
	import { generateIndeces, buildKnotGeometry } from '../../lib/build-geometry';

	interface Props {
		currentBench: WorkbenchTag;
	}

	const { currentBench }: Props = $props();

	const defaultAspectRatio = 9.098504293;
	const defaultTubeRadius = 0.25;
	const tAmount = 180;
	const uAmount = 20;
	let aspectRatio = $state<number>(defaultAspectRatio);
	let tubeRadius = $state<number>(defaultTubeRadius);
	let triggerInvalidate = $state<(() => void) | undefined>(undefined);
	const sampleAmounts = new SampleAmounts(tAmount, uAmount, 1);
	const uSampleRange: Range = { start: 0, stop: 2 * Math.PI };

	const knotCalculationBuffer = createKnotCalculationData(sampleAmounts);

	const indecesBuffer = new Uint32Array(6 * tAmount * uAmount);
	const indeces = new BufferAttribute(generateIndeces(indecesBuffer, sampleAmounts), 1);

	const positionsBuffer = new Float32Array(
		knotCalculationBuffer.geometrySamples.globalPositions.length
	);
	const positions = new BufferAttribute(positionsBuffer, 3);

	const rawNormals = new Float64Array(3 * tAmount * uAmount);
	const normalsBuffer = new Float32Array(3 * tAmount * uAmount);
	const normals = new BufferAttribute(normalsBuffer, 3);

	const geometry = new BufferGeometry();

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

	$effect(() => {
		const shape = new Shape(aspectRatio, tubeRadius);
		const vSampleRange: Range = { start: tubeRadius, stop: tubeRadius };
		const sampleConfig: SampleConfig = { sampleAmounts, uSampleRange, vSampleRange };
		const geometrySamples = calculateGeometrySamples(shape, knotCalculationBuffer, sampleConfig);
		positionsBuffer.set(geometrySamples.globalPositions);
		calculateSurfaceNormal(rawNormals, geometrySamples);
		normalsBuffer.set(rawNormals);

		buildKnotGeometry(geometry, positions, indeces, normals);

		triggerInvalidate?.();
	});
</script>

<aside class="side-panel">
	{#if currentBench === 'shape'}
		<ShapePanel bind:aspectRatio bind:tubeRadius />
	{:else if currentBench === 'orbit'}
		<OrbitPanel />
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
			<ShapeScene {geometry} onready={(fn: () => void) => (triggerInvalidate = fn)} />
		</T.Group>
		<T.Group visible={currentBench === 'orbit'}>
			<OrbitScene />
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
