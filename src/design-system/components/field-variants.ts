/**
 * Shared surface treatment for text fields and select triggers.
 *
 * `filled` carries its own surface and needs no edge on the page background.
 * `outline` is for white-on-white, where only a hairline separates the field.
 * Both keep a transparent border in their base classes so the two variants
 * measure the same and focus/invalid states can recolor the edge.
 */
export const fieldVariants = {
  filled: "bg-card",
  outline: "border-input",
}

export type FieldVariant = keyof typeof fieldVariants
