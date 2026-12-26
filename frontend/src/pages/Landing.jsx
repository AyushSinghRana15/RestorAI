import { Link } from 'react-router-dom'
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider'
import { ArrowRight, Eye, House, Undo2 } from 'lucide-react'
import CupDemo from '../components/CupDemo'
import Site, { Edge, Invite } from '../components/Site'
import Timeline from '../components/Timeline'

const steps = [
  { image: '/samples/cat-marked', alt: 'Cracks marked in red on the cat photo', tilt: '-rotate-2', title: 'Mend the cracks', text: 'RestorAI marks the cracks and fills them in. Missed one? Paint over it with the brush.' },
  { image: '/photos/picnic-1974-restored', alt: 'A 1974 picnic photo with its colours restored', tilt: 'rotate-1', title: 'Bring back the colour', text: 'The faded shades still in your photo are revived first. AI helps where colour has gone.' },
  { image: '/samples/cup', alt: 'A red cup and saucer', tilt: '-rotate-1', title: 'Make it look right', text: 'Click a dress, a wall or the sky and choose the colour you remember.' },
]
const prints = [
  { image: 'couple-1940', place: 'left-0 top-0 w-[40%] -rotate-[8deg]', delay: 80 },
  { image: 'fishing-1940', place: 'right-0 top-[1%] w-[39%] rotate-[7deg]', delay: 160 },
  { image: 'sledges-1915', place: 'bottom-0 left-[1%] w-[43%] rotate-[5deg]', delay: 240 },
  { image: 'father-1940', place: '-bottom-[5%] right-[1%] w-[27%] -rotate-[6deg]', delay: 320 },
]
const promises = [
  { icon: Eye, tint: 'bg-sky-soft text-sky-dark', title: 'You see every change', text: 'Check the cracks before anything is repaired, then compare before and after.' },
  { icon: Undo2, tint: 'bg-sun-soft text-sun-dark', title: 'Your original is safe', text: 'RestorAI works on a copy, so you can try again as often as you like.' },
  { icon: House, tint: 'bg-coral-soft text-coral-dark', title: 'No outside AI service', text: 'The AI runs on the same computer as RestorAI. Your photo is not passed on.' },
]

export default function Landing() {
  return (
    <Site top="bg-sun-band">
      <section className="bg-sun-band">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-28 pt-8 sm:px-6 sm:pb-40 lg:grid-cols-[1fr_1.35fr] lg:gap-10 lg:pt-12">
          <div>
            <h1 className="text-5xl font-extrabold leading-[1.06] tracking-tight sm:text-6xl xl:text-7xl">Give old family photos a new life</h1>
            <p className="mt-6 max-w-md text-xl leading-relaxed text-ink/80">Mend the cracks, revive the faded colours, and share the memories again.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/dashboard" className="btn btn-primary px-7 py-3.5 text-base">Restore a photo <ArrowRight size={18} aria-hidden="true" /></Link>
              <Link to="/dashboard?sample=1" className="btn px-7 py-3.5 text-base">Try our sample</Link>
            </div>
          </div>
          <div className="relative py-[21%]">
            {prints.map(({ image, place, delay }) => (
              <div key={image} aria-hidden="true" className={`absolute ${place}`}><div className="print settle p-2 sm:p-3" style={{ animationDelay: `${delay}ms` }}><img src={`/photos/${image}.jpg`} alt="" className="w-full rounded-lg" /></div></div>
            ))}
            <figure className="print tape relative mx-auto w-[74%] rotate-1 p-2 sm:p-3">
              <ReactCompareSlider className="rounded-lg" style={{ aspectRatio: '1200/798' }} position={52}
                itemOne={<ReactCompareSliderImage src="/samples/cat-damaged.jpg" alt="Photo of a cat, cracked and faded" />}
                itemTwo={<ReactCompareSliderImage src="/samples/cat-restored.jpg" alt="The same photo after RestorAI repaired it" />} />
              <figcaption className="px-1 pt-2 text-center text-xs font-semibold text-muted sm:pt-3 sm:text-sm">Drag to compare. We added this damage for the demo.</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="relative bg-accent-dark pb-28 pt-12 text-white sm:pb-40">
        <Edge className="text-accent-dark" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">From damaged to dear again</h2>
          <ol className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8">
            {steps.map(({ image, alt, tilt, title, text }, i) => (
              <li key={title}>
                <div className={`print text-ink ${tilt}`}><img src={`${image}.jpg`} alt={alt} loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover" /></div>
                <h3 className="mt-7 flex items-center gap-3 text-xl font-extrabold"><span className="badge h-9 w-9 rounded-full bg-sun text-base text-ink">{i + 1}</span>{title}</h3>
                <p className="mt-2 leading-relaxed text-[#d8ece8]">{text}</p>
              </li>
            ))}
          </ol>
          <Link to="/how-it-works" className="btn mt-12">See each step up close <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </section>

      <section className="relative bg-page pb-32 pt-12 sm:pb-44">
        <Edge className="text-page" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Was it red, or was it teal?</h2>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">You remember the real colours better than any AI. Try it on this cup: the shine and shadows stay where they were.</p>
        </div>
        <CupDemo />
        </div>
      </section>

      <Timeline />

      <section className="relative bg-page pb-14 pt-8">
        <Edge className="text-page" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="sr-only">Our promises</h2>
        <ul className="card grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
          {promises.map(({ icon: Icon, tint, title, text }) => (
            <li key={title} className="p-8"><span className={`badge h-11 w-11 ${tint}`}><Icon size={22} aria-hidden="true" /></span>
              <h3 className="mt-4 text-lg font-extrabold">{title}</h3><p className="mt-1.5 leading-relaxed text-muted">{text}</p></li>
          ))}
        </ul>
        </div>
      </section>
      <Invite title="Which photo will you start with?" />
    </Site>
  )
}
