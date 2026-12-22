<script lang="ts">
	import { T, useThrelte } from '@threlte/core';
	import { onMount } from 'svelte';
	import type { BufferGeometry } from 'three';

	const { invalidate } = useThrelte();

	interface Props {
		knotGeometry: BufferGeometry;
		onready: (invalidate: () => void) => void;
	}

	let { knotGeometry, onready }: Props = $props();

	onMount(() => {
		onready?.(invalidate);
	});
</script>

<T.AmbientLight intensity={0.5} />

<T.Mesh geometry={knotGeometry} dispose={false}>
	<T.MeshStandardMaterial color="royalblue" flatShading={false} />
</T.Mesh>
