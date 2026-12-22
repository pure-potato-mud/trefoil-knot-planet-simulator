<script lang="ts">
	import { T, useThrelte } from '@threlte/core';
	import { Grid, MeshLineMaterial } from '@threlte/extras';
	import { onMount } from 'svelte';
	import type { BufferGeometry } from 'three';

	const { invalidate } = useThrelte();

	interface Props {
		orbitGeometry: BufferGeometry;
		onready: (invalidate: () => void) => void;
	}

	const { orbitGeometry, onready }: Props = $props();

	onMount(() => {
		onready?.(invalidate);
	});
</script>

<Grid
	plane="xy"
	infiniteGrid
	backgroundOpacity={0.5}
	backgroundColor="#4f4f4f"
	cellSize={1}
	cellColor="#6f6f6f"
	sectionSize={10}
	sectionColor="#6f6f6f"
	sectionThickness={1}
	fadeDistance={30}
	fadeStrength={1}
	fadeOrigin={[0, 0, 0]}
/>

<T.LineLoop geometry={orbitGeometry}>
	<MeshLineMaterial width={0.01} color="#afffcf" transparent={false} />
</T.LineLoop>

<T.AxesHelper args={[10]} />
