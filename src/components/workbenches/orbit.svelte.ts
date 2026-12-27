import { BufferAttribute, BufferGeometry } from 'three';
import {
	calculatePreviewOrbitSamples,
	type SpinAxisElements,
	type OrbitalElements
} from '../../lib/orbit-simulator';
import { buildLineGeometry } from '../../lib/build-geometry';

const TO_ARC = Math.PI / 180;

export class OrbitWorkbench {
	ascendingNode = $state(300);
	inclination = $state(210);
	periapsis = $state(50);
	eccentricity = $state(0.610954855);
	azimuth = $state(10);
	tilt = $state(23);
	sceneTrigger = $state<(() => void) | undefined>(undefined);
	readonly geometry = new BufferGeometry();

	orbitalElements = $derived<OrbitalElements>({
		ascendingNode: this.ascendingNode * TO_ARC,
		inclination: this.inclination * TO_ARC,
		periapsis: this.periapsis * TO_ARC,
		eccentricity: this.eccentricity
	});

	spinAxisElements = $derived<SpinAxisElements>({
		azimuth: this.azimuth * TO_ARC,
		tilt: this.tilt * TO_ARC
	});

	constructor() {
		const orbitSampleAmount = 72;
		const orbitalQuat = new Float64Array(4);
		const orbitPositions = new Float64Array(3 * orbitSampleAmount);
		const orbitPosBuffer = new Float32Array(3 * orbitSampleAmount);
		const orbitPos = new BufferAttribute(orbitPosBuffer, 3);

		$effect(() => {
			calculatePreviewOrbitSamples(
				orbitPositions,
				orbitalQuat,
				orbitSampleAmount,
				this.orbitalElements
			);
			orbitPosBuffer.set(orbitPositions);
			buildLineGeometry(this.geometry, orbitPos);
			this.sceneTrigger?.();
		});
	}
}
