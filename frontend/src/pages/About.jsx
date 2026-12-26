import { HeartHandshake, Lightbulb, ShieldCheck } from 'lucide-react'
import Site, { Invite, PageTitle, REPO } from '../components/Site'

const beliefs = [
  { icon: HeartHandshake, tint: 'bg-coral-soft', badge: 'bg-coral text-white', title: 'Your photo leads', text: 'We work from what is still there. Surviving colours are strengthened before AI adds any, and undamaged areas are never repainted during crack repair.' },
  { icon: Lightbulb, tint: 'bg-sun-soft', badge: 'bg-sun text-ink', title: 'You know best', text: 'AI never met your grandmother. That’s why you can correct the cracks it finds and change any colour it chooses.' },
  { icon: ShieldCheck, tint: 'bg-sky-soft', badge: 'bg-sky text-ink', title: 'Honest about guesses', text: 'When a photo has no colour left, we say that the new colours are guesses. A restored photo is a loving interpretation, not a record.' },
]

export default function About() {
  return (
    <Site>
      <PageTitle title="Old photos deserve another look">Paper cracks and colours fade, but the people and places in a photo still matter. RestorAI helps you see them clearly again.</PageTitle>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-24 sm:px-6 md:grid-cols-2">
        <div className="relative mx-auto h-72 w-full max-w-md sm:h-80">
          <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sun-soft" aria-hidden="true" />
          <div className="print absolute left-0 top-0 w-[68%] -rotate-6"><img src="/samples/cat-damaged.jpg" alt="A cracked and faded photo of a cat" className="rounded-lg" /></div>
          <div className="print absolute bottom-0 right-0 w-[68%] rotate-3"><img src="/samples/cat-restored.jpg" alt="The same photo, restored" className="rounded-lg" /></div>
        </div>
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">Why RestorAI exists</h2>
          <div className="mt-4 space-y-4 text-lg leading-relaxed text-muted">
            <p>Good restoration usually takes special software and a lot of practice. We wanted something anyone in the family could use, with clear steps and plain words.</p>
            <p>Several AI models do the slow work: filling cracks, reviving colour and sharpening faces. The decisions stay with you.</p>
          </div>
        </div>
      </section>
      <section className="bg-white py-20"><div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">What we believe</h2>
        <ul className="mt-10 grid gap-5 md:grid-cols-3">
          {beliefs.map(({ icon: Icon, tint, badge, title, text }) => (
            <li key={title} className={`rounded-3xl p-7 ${tint}`}><span className={`badge h-12 w-12 ${badge}`}><Icon size={24} aria-hidden="true" /></span>
              <h3 className="mt-5 text-xl font-extrabold">{title}</h3><p className="mt-2 leading-relaxed text-[#5f4f48]">{text}</p></li>
          ))}
        </ul>
      </div></section>
      <section className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <h2 className="text-3xl font-extrabold tracking-tight">Open for everyone to see</h2>
        <p className="mt-4 text-lg leading-relaxed text-muted">RestorAI is an open source project by Ayush Singh Rana. It builds on the work of the researchers behind Microsoft’s scratch detector, LaMa, SIGGRAPH17, GFPGAN, facexlib and Real-ESRGAN.</p>
        <a href={REPO} target="_blank" rel="noreferrer" className="btn mt-7 px-6 py-3">View the source code</a>
      </section>
      <Invite title="Have a photo in mind?" />
    </Site>
  )
}
