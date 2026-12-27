import { BufferAttribute, BufferGeometry, Mesh, Raycaster, type Intersection } from 'three';

import {
	calculateGeometrySamples,
	calculateSurfaceNormal,
	createKnotCalculationData,
	SampleAmounts,
	Shape,
	type SampleConfig
} from '../../knot-generator';
import {
	calculateOrbitSamples,
	calculateSpinAxisQuat,
	type OrbitalElements,
	type OrbitSamples,
	type SpinAxisElements
} from '../../orbit-simulator';
import { generateIndices } from '../../build-geometry';

import type { LightMapSampleAmounts } from './type';

function assertIndexAmount(value: number, name: string) {
	if (!Number.isSafeInteger(value) || value < 1) {
		throw new RangeError(`invalid ${name}, it's too large to keep precision or not positive.`);
	}
}

function calculateLightingData(
	mesh: Mesh,
	raycaster: Raycaster,
	intersections: Intersection[],
	positionX: number,
	positionY: number,
	positionZ: number,
	normalX: number,
	normalY: number,
	normalZ: number,
	lightDirectionX: number,
	lightDirectionY: number,
	lightDirectionZ: number
): number {
	const diffuse = normalX * lightDirectionX + normalY * lightDirectionY + normalZ * lightDirectionZ;

	if (diffuse <= 0) return 0;

	const epsilon = 1e-7;

	raycaster.ray.origin.set(
		positionX + epsilon * normalX,
		positionY + epsilon * normalY,
		positionZ + epsilon * normalZ
	);
	raycaster.ray.direction.set(lightDirectionX, lightDirectionY, lightDirectionZ);

	intersections.length = 0;

	return raycaster.intersectObject(mesh, false, intersections).length > 0 ? 0 : diffuse;
}

function calculateKnotLightData(
	mesh: Mesh,
	raycaster: Raycaster,
	intersections: Intersection[],
	lightMapSamples: Float64Array,
	globalPositions: Float64Array,
	normals: Float64Array,
	tAmount: number,
	uAmount: number,
	lightMapIndex: number,
	lightDirectionX: number,
	lightDirectionY: number,
	lightDirectionZ: number
) {
	const lightMapOffset = lightMapIndex * tAmount * uAmount;

	for (let i = 0; i < tAmount; ++i) {
		const sampleOffset = i * uAmount;
		const lightMapRowOffset = lightMapOffset + sampleOffset;

		for (let j = 0; j < uAmount; ++j) {
			const sampleIndex = sampleOffset + j;
			const positionOffset = 3 * sampleIndex;
			const lightMapSampleIndex = lightMapRowOffset + j;

			const positionX = globalPositions[positionOffset];
			const positionY = globalPositions[positionOffset + 1];
			const positionZ = globalPositions[positionOffset + 2];

			const normalX = normals[positionOffset];
			const normalY = normals[positionOffset + 1];
			const normalZ = normals[positionOffset + 2];

			lightMapSamples[lightMapSampleIndex] = calculateLightingData(
				mesh,
				raycaster,
				intersections,
				positionX,
				positionY,
				positionZ,
				normalX,
				normalY,
				normalZ,
				lightDirectionX,
				lightDirectionY,
				lightDirectionZ
			);
		}
	}
}

export function generateLightMapLut(
	aspectRatio: number,
	tubeRadius: number,
	orbitalElements: OrbitalElements,
	spinAxisElements: SpinAxisElements,
	lightMapSampleAmounts: LightMapSampleAmounts
): Float64Array {
	const {
		knot: tAmount,
		tube: uAmount,
		revolution: orbitAmount,
		rotation: spinAmount
	} = lightMapSampleAmounts;

	assertIndexAmount(tAmount, 'knot amount');
	assertIndexAmount(uAmount, 'tube amount');
	assertIndexAmount(orbitAmount, 'revolution amount');
	assertIndexAmount(spinAmount, 'rotation amount');

	// create shape and sample config
	const shape = new Shape(aspectRatio, tubeRadius);
	const sampleAmounts = new SampleAmounts(tAmount, uAmount, 1);

	const sampleConfig: SampleConfig = {
		sampleAmounts,
		uSampleRange: { start: 0, stop: 2 * Math.PI },
		vSampleRange: { start: tubeRadius, stop: tubeRadius }
	};

	// Allocate memory
	const total = tAmount * uAmount * orbitAmount * spinAmount;
	assertIndexAmount(total, 'total amount');

	const lightMapSamples = new Float64Array(total);
	const knotCalculationData = createKnotCalculationData(sampleAmounts);
	const normals = new Float64Array(3 * tAmount * uAmount);
	const indices = new Uint32Array(6 * tAmount * uAmount);

	const orbitQuat = new Float64Array(4);
	const spinAxisQuat = new Float64Array(4);

	const orbitPositions = new Float64Array(3 * orbitAmount);
	const noonQuats = new Float64Array(4 * orbitAmount);

	const orbitSamples: OrbitSamples = {
		orbitPositions,
		noonQuats
	};

	// Calculate orbit data
	calculateOrbitSamples(orbitSamples, orbitQuat, orbitAmount, orbitalElements);
	calculateSpinAxisQuat(spinAxisQuat, orbitQuat, spinAxisElements);

	// Calculate knot data
	generateIndices(indices, sampleAmounts);

	const geometrySamples = calculateGeometrySamples(shape, knotCalculationData, sampleConfig);

	const { globalPositions } = geometrySamples;
	calculateSurfaceNormal(normals, geometrySamples);

	// Create Three.js related data
	const geometry = new BufferGeometry();

	geometry.setAttribute('position', new BufferAttribute(globalPositions, 3));
	geometry.setAttribute('normal', new BufferAttribute(normals, 3));
	geometry.setIndex(new BufferAttribute(indices, 1));
	geometry.computeBoundsTree();

	const mesh = new Mesh(geometry);

	const raycaster = new Raycaster();
	raycaster.firstHitOnly = true;
	raycaster.far = 1;

	const intersections: Intersection[] = [];

	// Calculate lighting data
	const qpx = spinAxisQuat[0];
	const qpy = spinAxisQuat[1];
	const qpz = spinAxisQuat[2];
	const qpw = spinAxisQuat[3];

	for (let i = 0; i < spinAmount; ++i) {
		const theta = (Math.PI * i) / spinAmount;

		const qsz = Math.sin(theta);
		const qsw = Math.cos(theta);

		const lightMapRowOffset = i * orbitAmount;

		for (let j = 0; j < orbitAmount; ++j) {
			const noonOffset = 4 * j;
			const orbitPositionOffset = 3 * j;
			const lightMapIndex = lightMapRowOffset + j;

			const orbitX = orbitPositions[orbitPositionOffset];
			const orbitY = orbitPositions[orbitPositionOffset + 1];
			const orbitZ = orbitPositions[orbitPositionOffset + 2];

			// Direction from the knot to the light source
			const inverseOrbitDistance = -1 / Math.hypot(orbitX, orbitY, orbitZ);

			const lightX = orbitX * inverseOrbitDistance;
			const lightY = orbitY * inverseOrbitDistance;
			const lightZ = orbitZ * inverseOrbitDistance;

			// Noon quaternion (rotation around the Z axis)
			const noonZ = noonQuats[noonOffset + 2];
			const noonW = noonQuats[noonOffset + 3];

			// Combine spin, noon and orbital quaternions
			const combinedZ = qsw * noonW - qsz * noonZ;
			const combinedW = qsw * noonZ + qsz * noonW;

			const rotationX = qpx * combinedZ + qpy * combinedW;
			const rotationY = qpy * combinedZ - qpx * combinedW;
			const rotationZ = qpz * combinedZ + qpw * combinedW;
			const rotationW = qpw * combinedZ - qpz * combinedW;

			// Transform light direction into knot-local coordinates
			const tx = 2 * (-rotationY * lightZ + rotationZ * lightY);
			const ty = 2 * (-rotationZ * lightX + rotationX * lightZ);
			const tz = 2 * (-rotationX * lightY + rotationY * lightX);

			const localLightDirectionX = lightX + rotationW * tx + (-rotationY * tz + rotationZ * ty);
			const localLightDirectionY = lightY + rotationW * ty + (-rotationZ * tx + rotationX * tz);
			const localLightDirectionZ = lightZ + rotationW * tz + (-rotationX * ty + rotationY * tx);

			calculateKnotLightData(
				mesh,
				raycaster,
				intersections,
				lightMapSamples,
				globalPositions,
				normals,
				tAmount,
				uAmount,
				lightMapIndex,
				localLightDirectionX,
				localLightDirectionY,
				localLightDirectionZ
			);
		}
	}

	return lightMapSamples;
}
