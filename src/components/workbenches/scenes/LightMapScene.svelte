<script lang="ts">
	import { T } from '@threlte/core';
	import type { BufferGeometry, DataTexture } from 'three';

	interface Props {
		knotGeometry: BufferGeometry;
		lightMapTexture: DataTexture;
	}

	let { knotGeometry, lightMapTexture }: Props = $props();
</script>

<T.AmbientLight intensity={0.5} />

<T.Mesh geometry={knotGeometry} dispose={false}>
	<T.MeshBasicMaterial
		map={lightMapTexture}
		color="white"
		flatShading={false}
		toneMapped={false}
	/>
</T.Mesh>
