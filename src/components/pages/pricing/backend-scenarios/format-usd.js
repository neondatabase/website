const formatUsd = (value) =>
  value === 0
    ? '$0'
    : value < 1
      ? `$${value.toFixed(2)}`
      : `$${Math.round(value).toLocaleString('en-US')}`;

export default formatUsd;
