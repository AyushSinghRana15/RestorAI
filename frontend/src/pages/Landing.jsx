import { Link } from 'react-router-dom'
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider'
import { ArrowRight, Eye, House, Undo2 } from 'lucide-react'
import CupDemo from '../components/CupDemo'
import Site, { Invite } from '../components/Site'

const steps = [
  { image: 'cat-marked', alt: 'Cracks marked in red on the cat photo', tilt: '-rotate-2', title: 'Mend the cracks', text: 'RestorAI marks the cracks and fills them in. Missed one? Paint over it with the brush.' },
  { image: 'cat-restored', alt: 'The cat photo with its colours restored', tilt: 'rotate-1', title: 'Bring back the colour', text: 'The faded shades still in your photo are revived first. AI helps where colour has gone.' },
  { image: 'cup', alt: 'A red cup and saucer', tilt: '-rotate-1', title: 'Make it look right', text: 'Click a dress, a wall or the sky and choose the colour you remember.' },
]
const promises = [
  { icon: Eye, tint: 'bg-sky-soft text-sky-dark', title: 'You see every change', text: 'Check the cracks before anything is repaired, then compare before and after.' },
  { icon: Undo2, tint: 'bg-sun-soft text-sun-dark', title: 'Your original is safe', text: 'RestorAI works on a copy, so you can try again as often as you like.' },
  { icon: House, tint: 'bg-coral-soft text-coral-dark', title: 'No outside AI service', text: 'The AI runs on the same computer as RestorAI. Your photo is not passed on.' },
]

export default function Landing() {
  return (
    <Site>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-24 pt-8 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:pb-32 lg:pt-14">
        <div>
          <h1 className="text-5xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">Give old family photos a new life</h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">Mend the cracks, revive the faded colours, and share the memories again.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/dashboard" className="btn btn-primary px-7 py-3.5 text-base">Restore a photo <ArrowRight size={18} aria-hidden="true" /></Link>
            <Link to="/dashboard?sample=1" className="btn px-7 py-3.5 text-base">Try our sample</Link>
          </div>
        </div>
        <div className="relative">
          <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-sun-soft" aria-hidden="true" />
          <div className="absolute -bottom-10 -left-8 h-40 w-40 rounded-full bg-coral-soft" aria-hidden="true" />
          <figure className="print relative rotate-1">
            <ReactCompareSlider className="rounded-lg" style={{ aspectRatio: '1200/798' }} position={52}
              itemOne={<ReactCompareSliderImage src="/samples/cat-damaged.jpg" alt="Photo of a cat, cracked and faded" />}
              itemTwo={<ReactCompareSliderImage src="/samples/cat-restored.jpg" alt="The same photo after RestorAI repaired it" />} />
            <figcaption className="px-1 pb-1 pt-3 text-center text-sm font-semibold text-muted">Drag to compare. Cracks and fading were added for this demo.</figcaption>
          </figure>
        </div>
      </section>

      <section className="bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">From damaged to dear again</h2>
          <ol className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8">
            {steps.map(({ image, alt, tilt, title, text }, i) => (
              <li key={title}>
                <div className={`print ${tilt}`}><img src={`/samples/${image}.jpg`} alt={alt} loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover" /></div>
                <h3 className="mt-7 flex items-center gap-3 text-xl font-extrabold"><span className="badge h-8 w-8 rounded-full bg-accent text-base text-white">{i + 1}</span>{title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ol>
          <Link to="/how-it-works" className="btn mt-12">See each step up close <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Was it red, or was it teal?</h2>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">You remember the real colours better than any AI. Try it on this cup: the shine and shadows stay where they were.</p>
        </div>
        <CupDemo />
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <h2 className="sr-only">Our promises</h2>
        <ul className="card grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
          {promises.map(({ icon: Icon, tint, title, text }) => (
            <li key={title} className="p-8"><span className={`badge h-11 w-11 ${tint}`}><Icon size={22} aria-hidden="true" /></span>
              <h3 className="mt-4 text-lg font-extrabold">{title}</h3><p className="mt-1.5 leading-relaxed text-muted">{text}</p></li>
          ))}
        </ul>
      </section>
      <Invite title="Which photo will you start with?" />
    </Site>
  )
}
