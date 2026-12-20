<script lang="ts">
	type Scale = 'linear' | 'logarithmic';

	interface Props {
		name: string;
		scale: Scale;
		value: number;
		min: number;
		max: number;
		step: number;
	}

	let { name, scale, value = $bindable(), min, max, step }: Props = $props();

	let inputValue = $state(String(value));
	let inputError = $state('');

	const formatter = Intl.NumberFormat('en-US', {
		maximumFractionDigits: 9,
		useGrouping: false
	});

	function fromSliderValue(x: number, scale: Scale): number {
		return scale === 'linear' ? x : Math.pow(10, x);
	}

	function toSliderValue(x: number, scale: Scale): number {
		return scale === 'linear' ? x : Math.log10(x);
	}

	// Keep the input synchronized with external value changes.
	$effect(() => {
		inputValue = formatter.format(value);
		inputError = '';
	});

	function applyInput() {
		const next = Number(inputValue);

		if (inputValue.trim() === '' || !Number.isFinite(next)) {
			inputError = 'Please enter a valid number.';
			return;
		}

		const minValue = fromSliderValue(min, scale);
		const maxValue = fromSliderValue(max, scale);

		if (scale === 'logarithmic' && next <= 0) {
			inputError = 'Value must be greater than zero.';
			return;
		}

		if (next < minValue || next > maxValue) {
			inputError = `Value must be between ${minValue} and ${maxValue}.`;
			return;
		}

		value = next;
		inputValue = String(next);
		inputError = '';
	}
</script>

<label class="parameter">
	<div class="control">
		<span>{name}</span>
		<output>{formatter.format(value)}</output>
	</div>

	<input
		type="range"
		{min}
		{max}
		{step}
		bind:value={() => toSliderValue(value, scale), (v) => (value = fromSliderValue(v, scale))}
	/>

	<div class="number-input">
		<input
			type="text"
			inputmode="decimal"
			bind:value={inputValue}
			aria-label={`${name} numeric value`}
		/>

		<button type="button" onclick={applyInput}> Apply </button>
	</div>

	{#if inputError}
		<span class="error">{inputError}</span>
	{/if}
</label>

<style>
	.parameter {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.control {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	input {
		grid-column: 1 / -1;
		width: 100%;
	}

	.number-input {
		display: flex;
		gap: 0.5rem;
	}

	.number-input input {
		min-width: 0;
		flex: 1;
	}

	.error {
		color: #e55;
		font-size: 0.8rem;
	}

	output {
		font-family: var(--mono);
		font-variant-numeric: tabular-nums;
	}
</style>
