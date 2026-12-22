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
	import { generateIndeces, buildKnotGeometry, buildLineGeometry } from '../../lib/build-geometry';
	import { calculatePreviewOrbitSamples, type OrbitalElements } from '../../lib/orbit-simulator';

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
	let shapeSceneTrigger = $state<(() => void) | undefined>(undefined);
	const sampleAmounts = new SampleAmounts(tAmount, uAmount, 1);
	const uSampleRange: Range = { start: 0, stop: 2 * Math.PI };

	const knotCalculationBuffer = createKnotCalculationData(sampleAmounts);

	const knotIndecesBuffer = new Uint32Array(6 * tAmount * uAmount);
	const knotIndeces = new BufferAttribute(generateIndeces(knotIndecesBuffer, sampleAmounts), 1);

	const knotPosBuffer = new Float32Array(
		knotCalculationBuffer.geometrySamples.globalPositions.length
	);
	const knotPos = new BufferAttribute(knotPosBuffer, 3);

	const knotRawNormals = new Float64Array(3 * tAmount * uAmount);
	const knotNormalsBuffer = new Float32Array(3 * tAmount * uAmount);
	const knotNormals = new BufferAttribute(knotNormalsBuffer, 3);

	const knotGeometry = new BufferGeometry();

	$effect(() => {
		const shape = new Shape(aspectRatio, tubeRadius);
		const vSampleRange: Range = { start: tubeRadius, stop: tubeRadius };
		const sampleConfig: SampleConfig = { sampleAmounts, uSampleRange, vSampleRange };
		const geometrySamples = calculateGeometrySamples(shape, knotCalculationBuffer, sampleConfig);
		knotPosBuffer.set(geometrySamples.globalPositions);
		calculateSurfaceNormal(knotRawNormals, geometrySamples);
		knotNormalsBuffer.set(knotRawNormals);

		buildKnotGeometry(knotGeometry, knotPos, knotIndeces, knotNormals);

		shapeSceneTrigger?.();
	});

	const orbitalQuat = new Float64Array(4);
	const orbitSampleAmount = 72;
	const orbitPotisions = new Float64Array(3 * orbitSampleAmount);
	const orbitPosBuffer = new Float32Array(3 * orbitSampleAmount);
	const orbitPos = new BufferAttribute(orbitPosBuffer, 3);
	let orbitSceneTrigger = $state<(() => void) | undefined>(undefined);
	let ascendingNode = $state<number>(300);
	let inclination = $state<number>(210);
	let periapsis = $state<number>(50);
	let eccentricity = $state<number>(0.610954855);
	let azimuth = $state<number>(0);
	let tilt = $state<number>(0);
	const toArc = Math.PI / 180;
	const orbitalElements = $derived<OrbitalElements>({
		ascendingNode: ascendingNode * toArc,
		inclination: inclination * toArc,
		periapsis: periapsis * toArc,
		eccentricity
	});

	const lineGeometry = new BufferGeometry();

	$effect(() => {
		calculatePreviewOrbitSamples(orbitPotisions, orbitalQuat, orbitSampleAmount, orbitalElements);
		orbitPosBuffer.set(orbitPotisions);

		buildLineGeometry(lineGeometry, orbitPos);

		orbitSceneTrigger?.();
	});
</script>

<aside class="side-panel">
	{#if currentBench === 'shape'}
		<ShapePanel bind:aspectRatio bind:tubeRadius />
	{:else if currentBench === 'orbit'}
		<OrbitPanel
			bind:ascendingNode
			bind:inclination
			bind:periapsis
			bind:eccentricity
			bind:azimuth
			bind:tilt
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
			<ShapeScene {knotGeometry} onready={(fn: () => void) => (shapeSceneTrigger = fn)} />
		</T.Group>
		<T.Group visible={currentBench === 'orbit'}>
			<OrbitScene
				orbitGeometry={lineGeometry}
				onready={(fn: () => void) => (orbitSceneTrigger = fn)}
			/>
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
