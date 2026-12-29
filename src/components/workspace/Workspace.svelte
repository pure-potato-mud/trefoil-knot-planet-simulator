<script lang="ts">
	import NavigationRail from '../navigation-rail/NavigationRail.svelte';
	import KnotPanel from '../panels/KnotPanel.svelte';
	import KnotScene from '../scenes/KnotScene.svelte';

	import { Canvas, T } from '@threlte/core';
	import { OrbitControls } from '@threlte/extras';
	import { KnotWorkbench } from './knot.svelte';

	const knot = new KnotWorkbench();

	const formatter = Intl.NumberFormat(undefined, {
		maximumFractionDigits: 9,
		useGrouping: false
	});
	const formatterGrouping = Intl.NumberFormat(undefined, {
		maximumFractionDigits: 9,
		useGrouping: true
	});

	function format(x: number): string {
		return formatter.format(x);
	}
	function formatGrouping(x: number): string {
		return formatterGrouping.format(x);
	}
</script>

<main class="workspace flex-1 flex-row">
	<aside class="flex-row right-border">
		<NavigationRail />
		<div class="panel flex-1">
			<KnotPanel
				disabled={knot.areSamplesCreating}
				bind:aspectRatio={knot.aspectRatio}
				bind:tubeRadius={knot.tubeRadius}
				bind:tAmount={knot.tAmount}
				bind:uAmount={knot.uAmount}
				onReset={knot.onReset}
				onCalculate={knot.onCalculate}
				{format}
				{formatGrouping}
			/>
		</div>
	</aside>
	<div class="viewport-3d flex-1">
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
			<KnotScene
				knotGeometry={knot.previewGeometry}
				onready={(fn: () => void) => (knot.sceneTrigger = fn)}
			/>
		</Canvas>
	</div>
</main>

<style>
	aside {
		width: 36%;
	}

	div.panel {
		overflow-y: scroll;
	}

	div.viewport-3d {
		min-width: 0;
		min-height: 0;
	}
</style>
