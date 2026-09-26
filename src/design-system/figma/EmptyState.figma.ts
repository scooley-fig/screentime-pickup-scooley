// url=https://www.figma.com/design/QL2ziCPwTmHCUqlQCmhi5t/Pickup---Brand?node-id=66-433
// source=https://github.com/figma/screentime-pickup/blob/main/src/design-system/patterns/empty-state.tsx
// component=EmptyState
import figma from 'figma'
const instance = figma.selectedInstance

const titleNode = instance.findText('Nothing here yet')
const descriptionNode = instance.findText('Save items to find them here later.')
const title = titleNode.type === 'TEXT' ? titleNode.textContent : 'Nothing here yet'
const description =
  descriptionNode.type === 'TEXT'
    ? descriptionNode.textContent
    : 'Save items to find them here later.'
export default {
  example: figma.code`<EmptyState icon={ShoppingBagIcon} title="${title}" description="${description}" />`,
  imports: [
    'import { EmptyState } from "@pickup/design-system"',
    'import { ShoppingBagIcon } from "@heroicons/react/24/outline"',
  ],
  id: 'empty-state',
  metadata: { nestable: true },
}
