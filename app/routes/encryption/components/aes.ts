// The steps of one round of AES. A block is 16 bytes, filling a 4x4 square
// column by column, so the byte at `column`, `row` is at `column * 4 + row`.

/** Multiplies two bytes in AES's field, GF(2^8). */
function multiply(a: number, b: number) {
  let product = 0;
  for (let x = a, y = b; y > 0; y >>= 1) {
    if (y & 1) product ^= x;
    x = (x << 1) ^ (x & 0x80 ? 0x11b : 0);
  }
  return product;
}

const rotate = (byte: number, by: number) => ((byte << by) | (byte >> (8 - by))) & 0xff;

/** What each byte is substituted with: its inverse in the field, scrambled. */
export const SBOX = Array.from({ length: 256 }, (_, byte) => {
  let inverse = 0;
  for (let other = 1; byte && other < 256; other++) {
    if (multiply(byte, other) === 1) {
      inverse = other;
      break;
    }
  }
  return inverse ^ rotate(inverse, 1) ^ rotate(inverse, 2) ^ rotate(inverse, 3) ^ rotate(inverse, 4) ^ 0x63;
});

export const addKey = (block: number[], key: number[]) => block.map((byte, index) => byte ^ key[index]);

export const substituteBytes = (block: number[]) => block.map((byte) => SBOX[byte]);

/** Row `n` moves `n` places left, wrapping around. */
export const shiftRows = (block: number[]) =>
  block.map((_, index) => {
    const row = index % 4;
    const column = Math.floor(index / 4);
    return block[((column + row) % 4) * 4 + row];
  });

export const MIX = [
  [2, 3, 1, 1],
  [1, 2, 3, 1],
  [1, 1, 2, 3],
  [3, 1, 1, 2],
];

export const mixColumns = (block: number[]) =>
  block.map((_, index) => {
    const row = index % 4;
    const column = index - row;
    return MIX[row].reduce((sum, factor, i) => sum ^ multiply(factor, block[column + i]), 0);
  });
