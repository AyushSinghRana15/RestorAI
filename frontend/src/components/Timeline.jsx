import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider'
import { Edge } from './Site'

const eras = [
  { year: '1890s', name: 'Tintypes', image: 'portrait-1895', alt: 'Studio portrait of three women and a man, about 1895', tilt: '-rotate-2', age: 'Printed on thin metal. They darken, scratch and lose their corners.', tip: '“Balanced” treats them as black and white.' },
  { year: '1900s', name: 'Black and white', image: 'beach-1905', alt: 'Women and children paddling at a beach in 1905', tilt: 'rotate-1', age: 'Spots and dust gather over time. Colour was never recorded.', tip: 'Choose “All new colour” and enjoy the guesswork.' },
  { year: '1940s', name: 'Early colour film', image: 'family-1940', alt: 'A family of seven at home in 1940', tilt: '-rotate-1', age: 'Some films, like this Kodachrome, have kept their colours for decades.', tip: 'A little brightness may be all it needs.' },
  { year: '1970s', name: 'Family snapshots', image: 'picnic-1974', alt: 'Families at a picnic in 1974, in a photo that has turned pink', tilt: 'rotate-2', age: 'The colours fade at different speeds, so photos often turn pink.', tip: 'Choose “Balanced” to clear the pink.' },
]
const file = (name) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name.replaceAll(' ', '_'))}`
const credits = [
  ['Tintype of a family, about 1895. Photographer unknown', 'Tintype of family, circa 1895 (PORTRAITS 1683).jpg'],
  ['South Beach, Washington, 1905. H. Ambrose Kiehl', 'Laura, Miriam and friends cooling their feet at South Beach below Fort Lawton, Washington, 1905 (KIEHL 274).jpeg'],
  ['Sledges in Central Park, 1915. Bain Collection', 'Children on sleds in Central Park, New York City LCCN94506037.jpg'],
  ['The Whinery family, 1940. Russell Lee', 'Jack Whinery, homesteader, and his family. Pie Town, New Mexico, October 1940.jpg'],
  ['Faro and Doris Caudill, 1940. Russell Lee', 'Faro and Doris Caudill, homesteaders. Pie Town, New Mexico, October 1940.jpg'],
  ['Father and daughter at a fair, 1940. Russell Lee', 'Homesteader feeding his daughter at the Pie Town 1a34142v.jpg'],
  ['Boys fishing, 1940. Marion Post Wolcott', 'Boys fishing in a bayou, Schriever, Louisiana (LOC fsac.1a34362).jpg'],
  ['Picnic in Tennessee, 1974. Jack Corn', 'GROUP OF MINERS AND THEIR FAMILIES RELAXING AT THE FIRST ANNUAL COMPANY PICNIC SPONSORED BY THE TENNESSEE... - NARA - 556522.jpg'],
]

export default function Timeline() {
  return (
    <section className="relative bg-sky-band pb-28 pt-16 lg:pb-36">
      <Edge className="text-sky-band" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Every decade fades differently</h2>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink/80">Find the photo that looks like yours, and see where to start.</p>
        <ol className="mt-12 grid gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7">
          {eras.map(({ year, name, image, alt, tilt, age, tip }) => (
            <li key={year}>
              <div className={`print tape relative ${tilt}`}><img src={`/photos/${image}.jpg`} alt={alt} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover object-[50%_25%]" /></div>
              <div className="relative mt-8 border-t-4 border-sky-dark/40 pt-5 before:absolute before:-top-3 before:left-0 before:h-5 before:w-5 before:rounded-full before:border-4 before:border-white before:bg-sky-dark">
                <h3><span className="block text-3xl font-extrabold text-sky-dark">{year}</span><span className="mt-1 block text-lg font-extrabold">{name}</span></h3>
                <p className="mt-2 leading-relaxed text-ink/80">{age}</p>
                <p className="mt-3 font-bold leading-relaxed text-sky-dark">{tip}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-20 grid items-center gap-10 lg:grid-cols-[1.5fr_1fr]">
          <figure className="print -rotate-1">
            <ReactCompareSlider className="rounded-lg" style={{ aspectRatio: '1100/727' }} position={50}
              itemOne={<ReactCompareSliderImage src="/photos/picnic-1974.jpg" alt="The 1974 picnic photo, faded to pink" />}
              itemTwo={<ReactCompareSliderImage src="/photos/picnic-1974-restored.jpg" alt="The same photo with its colours restored" />} />
          </figure>
          <div>
            <h3 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Fifty years of fading, gently undone</h3>
            <p className="mt-4 text-lg leading-relaxed text-ink/80">Time turned this picnic pink, not us. RestorAI cleared the tint and strengthened the colours that were still there. Drag to see the sky and the shirts come back.</p>
          </div>
        </div>
        <details className="mt-14 text-sm text-ink/80">
          <summary className="cursor-pointer font-bold">Photo credits</summary>
          <p className="mt-3">These photos are in the public domain. The people in them have no connection with RestorAI.</p>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">{credits.map(([label, name]) => <li key={label}><a className="underline hover:text-ink" href={file(name)} target="_blank" rel="noreferrer">{label}</a></li>)}</ul>
        </details>
      </div>
    </section>
  )
}
