import { useState } from "react";

const SHIFT = 2;
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWER = UPPER.toLowerCase();
const DIGITS = "0123456789";
// Spaces, commas, periods, question marks and dashes, shifted among themselves.
const PUNCTUATION = " ,.?-—";

function caesar(text: string, withPunctuation: boolean) {
  const alphabets = withPunctuation ? [UPPER, LOWER, DIGITS, PUNCTUATION] : [UPPER, LOWER, DIGITS];
  return [...text]
    .map((char) => {
      for (const symbols of alphabets) {
        const index = symbols.indexOf(char);
        if (index !== -1) return symbols[(index + SHIFT) % symbols.length];
      }
      // Anything else passes through untouched, which is what gives the text
      // away: its shape survives the cipher.
      return char;
    })
    .join("");
}

/**
 * Paragraphs run through a Caesar cipher with a shift of 2, with a toggle to
 * compare them against the original.
 */
export function EncryptedText({ paragraphs }: { paragraphs: string[] }) {
  const [showOriginal, setShowOriginal] = useState(false);
  const [withPunctuation, setWithPunctuation] = useState(false);

  return (
    <figure className="grid gap-y-3 text-base">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <label className="flex items-center gap-x-2 text-sm cursor-pointer select-none">
          <input
            type="checkbox"
            checked={withPunctuation}
            onChange={(event) => setWithPunctuation(event.target.checked)}
            className="size-4 accent-blue-9"
          />
          Encrypt punctuation and spaces
        </label>
        <button
          type="button"
          aria-pressed={showOriginal}
          onClick={() => setShowOriginal((current) => !current)}
          className="h-8 px-3 rounded-md bg-gray-3 ring ring-border text-sm hover:bg-gray-4 focus-visible:outline-2 focus-visible:outline-blue-8"
        >
          {showOriginal ? "Show encrypted" : "Show original"}
        </button>
      </div>
      <div className="grid gap-y-4 rounded bg-surface ring ring-border p-5 leading-relaxed [overflow-wrap:anywhere]">
        {paragraphs.map((paragraph) => (
          <p key={paragraph}>{showOriginal ? paragraph : caesar(paragraph, withPunctuation)}</p>
        ))}
      </div>
    </figure>
  );
}
