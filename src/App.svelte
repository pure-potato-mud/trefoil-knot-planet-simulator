<script lang="ts">
	import WorkBench from './components/workbenches/Workbench.svelte';
	import type { WorkbenchTag } from './lib/type';

	let currentBench = $state<WorkbenchTag>('shape');
</script>

<main class="app">
	<header class="toolbar">
		<h1>Tube Generator</h1>
	</header>

	<div class="workspace">
		<aside class="navigation-rail">
			<button
				class:active={currentBench === 'shape'}
				onclick={() => (currentBench = 'shape')}
				aria-label="Shape settings"
				aria-pressed={currentBench === 'shape'}
			>
				1
			</button>

			<button
				class:active={currentBench === 'orbit'}
				onclick={() => (currentBench = 'orbit')}
				aria-label="Texture settings"
				aria-pressed={currentBench === 'orbit'}
			>
				2
			</button>

			<button
				class:active={currentBench === 'light-map'}
				onclick={() => (currentBench = 'light-map')}
				aria-label="Light map settings"
				aria-pressed={currentBench === 'light-map'}
			>
				3
			</button>
		</aside>

		<WorkBench {currentBench} />
	</div>
</main>

<style>
	.app {
		width: 100%;
		height: 100vh;
		display: flex;
		flex-direction: column;
	}

	.toolbar {
		padding: 12px 20px;
		border-bottom: 1px solid #444;
	}

	.workspace {
		flex: 1;
		min-height: 0;
		display: flex;
	}

	.navigation-rail {
		width: 4%;
		min-width: 48px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		padding: 12px 0;
		border-right: 1px solid #444;
	}

	.navigation-rail button {
		width: 36px;
		height: 36px;
		border: none;
		border-radius: 8px;
		background: transparent;
		color: inherit;
		cursor: pointer;
	}

	.navigation-rail button:hover {
		background: #333;
	}

	.navigation-rail button.active {
		background: #555;
	}
</style>
