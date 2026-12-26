import Site, { Invite, PageTitle } from '../components/Site'

const stages = [
  { image: 'cat-damaged', title: 'Start with your photo', text: 'Use a scan, or take a picture of the print in even light. The clearer the photo, the more there is to work with.', tip: 'Avoid flash. It leaves a bright spot that hides detail.' },
  { image: 'cat-marked', title: 'Check the cracks', text: 'RestorAI marks lines that look like damage. You decide what stays: paint over a crack it missed, or erase a mark on a whisker, a wire or a thin pole.', tip: 'Everything in red is redrawn, so this is the step worth a minute of your time.' },
  { image: 'cat-repaired', title: 'Fill them in', text: 'AI looks at what surrounds each crack and paints a matching patch. The rest of the photo is left exactly as it was.', tip: 'Small cracks repair best. Large missing pieces are filled with a believable guess.' },
  { image: 'cat-restored', title: 'Revive the colour', text: 'The yellow tint goes first, then the faded shades are strengthened. AI adds colour mostly where none survived.', tip: 'Black and white photos hold no record of colour, so every colour added is a guess.' },
]

export default function HowItWorks() {
  return (
    <Site>
      <PageTitle title="How a photo gets mended">Follow one photo from start to finish. These are RestorAI’s real results, on a photo we cracked and faded for the demo.</PageTitle>
      <ol className="mx-auto max-w-6xl space-y-16 px-4 pb-24 sm:px-6 lg:space-y-24">
        {stages.map(({ image, title, text, tip }, i) => (
          <li key={title} className="grid items-center gap-8 md:grid-cols-2 lg:gap-16">
            <div className={`print ${i % 2 ? 'rotate-1 md:order-2' : '-rotate-1'}`}><img src={`/samples/${image}.jpg`} alt={`The sample photo: ${title.toLowerCase()}`} loading={i ? 'lazy' : undefined} className="aspect-[1200/798] w-full rounded-lg" /></div>
            <div>
              <h2 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl"><span className="badge h-10 w-10 rounded-full bg-accent text-lg text-white">{i + 1}</span>{title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-muted">{text}</p>
              <p className="mt-5 rounded-2xl bg-sun-soft px-5 py-4 text-sm font-semibold leading-relaxed text-sun-dark">{tip}</p>
            </div>
          </li>
        ))}
      </ol>
      <section className="mb-20 bg-white py-16"><div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <h2 className="text-3xl font-extrabold tracking-tight">Then make it yours</h2>
        <p className="mt-4 text-lg leading-relaxed text-muted">Click an area to change its colour, or adjust the whole photo’s brightness, contrast, warmth and saturation. You can also sharpen faces and double the size. When you’re happy, download it as a PNG or JPG.</p>
      </div></section>
      <Invite title="See it happen for yourself" action="Try our sample" to="/dashboard?sample=1" />
    </Site>
  )
}
