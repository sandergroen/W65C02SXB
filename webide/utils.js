export const parseHex = (hexStr) => parseInt(hexStr, 16);
export const parseBin = (binStr) =>  parseInt(binStr, 2);
export const hex = (n, x) => x.toString(16).toUpperCase().padStart(n, "0");
export const empty = (str) => /^\s*$/.test(str);