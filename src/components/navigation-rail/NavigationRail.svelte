<script lang="ts">
	import NavTabButton from './NavTabButton.svelte';

	let isNavExpanded: boolean = $state(false);
</script>

<nav class="flex-column right-border" class:expanded={isNavExpanded}>
	<div class="nav-list flex-1">
		<NavTabButton shortLabel="1" longLabel="shape" {isNavExpanded} />
		<NavTabButton shortLabel="2" longLabel="orbit" {isNavExpanded} />
		<NavTabButton shortLabel="3" longLabel="lignt map abcd" {isNavExpanded} />
	</div>
	<div class="nav-btm">
		<button
			type="button"
			class="style-1"
			onclick={() => {
				isNavExpanded = !isNavExpanded;
			}}
		>
			{isNavExpanded ? '<' : '>'}
		</button>
	</div>
</nav>

<style>
	button {
		width: 36px;
		height: 36px;
	}

	nav {
		width: 54px;
		padding: 12px 8px;
		transition: width 0.15s ease 0.1s;
	}

	nav.expanded {
		width: 162px;
		transition: width 0.2s ease;
	}
</style>
