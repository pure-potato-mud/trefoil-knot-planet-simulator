<script lang="ts">
	import { T, useThrelte } from '@threlte/core';
	import { OrbitControls } from '@threlte/extras';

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

	import { BufferAttribute, BufferGeometry } from 'three';

	const { invalidate } = useThrelte();

	interface Props {
		aspectRatio: number;
		tubeRadius: number;
	}

	let { aspectRatio, tubeRadius }: Props = $props();

	const tAmount = 180;
	const uAmount = 20;
	const sampleAmounts = new SampleAmounts(tAmount, uAmount, 1);
	const uSampleRange: Range = { start: 0, stop: 2 * Math.PI };
	const vSampleRange: Range = $derived({ start: tubeRadius, stop: tubeRadius });
	const buffer = createKnotCalculationData(sampleAmounts);
	const rawNormals = new Float64Array(3 * tAmount * uAmount);

	const indecesBuffer = new Uint32Array(6 * tAmount * uAmount);
	const normalsBuffer = new Float32Array(3 * tAmount * uAmount);
	const positionsBuffer = new Float32Array(buffer.geometrySamples.globalPositions.length);
	const tubeGeometry = new BufferGeometry();

	const indeces = new BufferAttribute(generateIndeces(indecesBuffer, sampleAmounts), 1);
	const positions = new BufferAttribute(positionsBuffer, 3);
	const normals = new BufferAttribute(normalsBuffer, 3);

	$effect(() => {
		const shape = new Shape(aspectRatio, tubeRadius);
		const sampleConfig: SampleConfig = { sampleAmounts, uSampleRange, vSampleRange };

		const geometrySamples = calculateGeometrySamples(shape, buffer, sampleConfig);
		calculateSurfaceNormal(rawNormals, geometrySamples);
		positionsBuffer.set(geometrySamples.globalPositions);
		normalsBuffer.set(rawNormals);

		buildKnotGeometry(tubeGeometry, positions, indeces, normals);

		invalidate();
	});
</script>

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

<T.AmbientLight intensity={0.5} />

<T.Mesh geometry={tubeGeometry}>
	<T.MeshStandardMaterial color="royalblue" flatShading={false} />
</T.Mesh>
