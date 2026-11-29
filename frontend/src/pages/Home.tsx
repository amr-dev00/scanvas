import { Generator } from '../generator/Generator'
import { HostedSection } from './HostedSection'
import { PlansSection } from './PlansSection'

export default function Home() {
  return (
    <>
      <Generator />
      <HostedSection />
      <PlansSection />
    </>
  )
}
