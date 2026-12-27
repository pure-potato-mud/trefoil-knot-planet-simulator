<script lang="ts">
	type Scale = 'linear' | 'logarithmic' | 'custom';
	type Type = 'float' | 'integer';

	interface BaseProps {
		name: string;
		scale: Scale;
		valuetype?: Type;
		disabled?: boolean;
		value: number;
		min: number;
		max: number;
		step: number;
	}

	type ConditionalProps =
		| {
				scale: Exclude<Scale, 'custom'>;
				fromValue?: never;
				toValue?: never;
		  }
		| {
				scale: 'custom';
				fromSliderValue: (x: number) => number;
				toSliderValue: (x: number) => number;
		  };

	type Props = BaseProps & ConditionalProps;

	let { name, valuetype = 'float', disabled, value = $bindable(), min, max, step, ...restProps }: Props = $props();

	let inputValue = $state(String(value));
	let inputError = $state('');

	const formatter = Intl.NumberFormat('en-US', {
		maximumFractionDigits: 9,
		useGrouping: false
	});

	const scale = $derived(restProps.scale);

	function fromSliderValue(x: number): number {
		switch (restProps.scale) {
			case 'linear': {
				return x;
			}
			case 'logarithmic': {
				return Math.pow(10, x);
			}
			case 'custom': {
				return restProps.fromSliderValue(x);
			}
		}
	}

	function toSliderValue(x: number): number {
		switch (restProps.scale) {
			case 'linear': {
				return x;
			}
			case 'logarithmic': {
				return Math.log10(x);
			}
			case 'custom': {
				return restProps.toSliderValue(x);
			}
		}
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

		if (valuetype === 'integer') {
			if (!Number.isInteger(next)) {
				inputError = 'Please enter a integer.';
				return;
			}
		}

		const minValue = fromSliderValue(min);
		const maxValue = fromSliderValue(max);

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
		{disabled}
		type="range"
		{min}
		{max}
		{step}
		bind:value={() => toSliderValue(value), (v) => (value = fromSliderValue(v))}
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
