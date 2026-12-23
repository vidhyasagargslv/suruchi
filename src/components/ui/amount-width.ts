// Estimate the width of Inter tabular amounts before first paint, in
// hundredths of an em. Separators are narrower than digits and ISO codes.
export function amountWidth(text: string) {
  let width = 0;
  for (const char of text) {
    if (char >= "0" && char <= "9") width += 65;
    else if (char === "," || char === "." || char === " ") width += 30;
    else if (char === "₹" || char === "-") width += 70;
    else width += 100;
  }
  return Math.max(1, width / 100);
}

// Soft breaks after grouping commas preserve the exact copied value and
// keep the final group together with the fractional digits.
export function amountGroups(text: string) {
  return text.split(/(?<=,)/);
}
