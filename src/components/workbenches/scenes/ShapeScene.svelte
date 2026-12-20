<script lang="ts">
	import { T, useThrelte } from '@threlte/core';
	import { onMount } from 'svelte';
	import type { BufferGeometry } from 'three';

	const { invalidate } = useThrelte();

	interface Props {
		geometry: BufferGeometry;
		onready: (invalidate: () => void) => void;
	}

	let { geometry, onready }: Props = $props();

	onMount(() => {
		onready?.(invalidate);
	});
</script>

<T.AmbientLight intensity={0.5} />

<T.Mesh {geometry} dispose={false}>
	<T.MeshStandardMaterial color="royalblue" flatShading={false} />
</T.Mesh>
