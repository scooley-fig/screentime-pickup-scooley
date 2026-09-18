// url=https://www.figma.com/design/cYhkEybFnRrkDkzkNFsvKM/Pickup-Design-System?node-id=2-75
// source=src/design-system/components/button.tsx
// component=Button
import figma from 'figma'
const instance = figma.selectedInstance

const variant = instance.getEnum('variant', {
  default: 'default',
  secondary: 'secondary',
  overlay: 'overlay',
})
const state = instance.getEnum('state', {
  default: 'default',
  hover: 'hover',
  disabled: 'disabled',
})

const label = instance.findText('Button')
const text = label && 'textContent' in label ? label.textContent : 'Button'

export default {
  example: figma.code`<Button variant="${variant}" ${state === 'disabled' ? 'disabled' : ''}>${text}</Button>`,
  imports: ['import { Button } from "@/design-system"'],
  id: 'button',
  metadata: { nestable: true },
}
