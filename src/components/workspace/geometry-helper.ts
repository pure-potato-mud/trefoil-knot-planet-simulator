import type { BufferAttribute, BufferGeometry } from 'three';

export function buildKnotGeometry(
	geometry: BufferGeometry,
	positions: BufferAttribute,
	indices: BufferAttribute,
	normals: BufferAttribute,
	uvs: BufferAttribute
): BufferGeometry {
	geometry.setAttribute('position', positions);
	positions.needsUpdate = true;
	geometry.setIndex(indices);
	geometry.setAttribute('normal', normals);
	normals.needsUpdate = true;
	geometry.setAttribute('uv', uvs);
	uvs.needsUpdate = true;
	geometry.computeBoundingSphere();

	return geometry;
}

export function buildLineGeometry(geometry: BufferGeometry, positions: BufferAttribute) {
	geometry.setAttribute('position', positions);
	positions.needsUpdate = true;

	return geometry;
}
