// The message for a number outside its limits. The smallest loan supply, 0.000001 ETH, has
// to read as that: rounded to three decimals it told the reader that 0 was allowed.
const shown = value => value.toLocaleString('en-US', { maximumFractionDigits: 6 });
export const allowedNumbers = ([min, max]) => `Enter a number from ${shown(min)} to ${shown(max)}.`;
