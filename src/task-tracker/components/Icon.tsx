import { artUrl } from '../sprites.ts'

type IconName = 'coin' | 'fish' | 'yarn' | 'tasks' | 'shop' | 'closet' | 'goals' | 'more' | 'heart'

/** Decorative only: the text or label next to it carries the meaning. */
export default function Icon({ name }: { name: IconName }) {
  return <img className="ic" src={artUrl(`icons/${name}`)} alt="" draggable={false} />
}
