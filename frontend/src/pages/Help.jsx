import { ChevronDown } from 'lucide-react'
import Site, { Invite, PageTitle, REPO } from '../components/Site'

const groups = [
  ['Getting started', [
    ['Which photos can I use?', 'JPG, PNG and WEBP files up to 20 MB. iPhone HEIC photos need to be saved as JPG first. Photos longer than 2,400 pixels are scaled down to that size.'],
    ['How long does it take?', 'Usually seconds for cracks and colour. Sharpening faces and doubling the size take longer. If other photos are waiting, you’ll see how many are ahead of yours.'],
    ['Will my original photo change?', 'No. RestorAI works on a copy, and the file on your device is never touched.'],
  ]],
  ['Better results', [
    ['Something was repaired that wasn’t damaged', 'Go back to Cracks, erase the red marks from that spot, and restore again. Writing, badges, wires and jewellery are the usual culprits.'],
    ['I can still see a line where a crack was', 'Go back to Cracks and paint a little wider than the crack, then restore again.'],
    ['The colours look wrong', 'Try “Only existing colour” to avoid AI guesses, or lower the colour strength. You can then fix single areas in the Colours step.'],
    ['A face doesn’t look like the person', 'Turn off “Sharpen faces” and restore again. That option redraws detail, which can change a face slightly.'],
    ['Select picks too much or too little', 'Undo, move “How much to select”, and click again. The brush and eraser can tidy the edges.'],
  ]],
  ['Saving your photo', [
    ['Should I choose PNG or JPG?', 'PNG keeps full quality and is best for printing or keeping. JPG is smaller and easier to send.'],
    ['Are my colour edits saved?', 'Not until you download. Edits live in your browser tab, so download before you close it.'],
    ['How do I delete my photo?', 'Choose “Delete photo” at the top of the restore page. The photo and its results are removed from the server.'],
  ]],
]

export default function Help() {
  return (
    <Site>
      <PageTitle title="How can we help?">Quick answers to the things people ask most.</PageTitle>
      <div className="mx-auto max-w-3xl space-y-12 px-4 pb-20 sm:px-6">
        {groups.map(([title, items]) => (
          <section key={title}><h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
            <div className="card mt-4 divide-y divide-line">
              {items.map(([q, a]) => (
                <details key={q} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 font-bold [&::-webkit-details-marker]:hidden">{q}<ChevronDown size={20} className="shrink-0 text-accent transition group-open:rotate-180" aria-hidden="true" /></summary>
                  <p className="px-6 pb-6 leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </div></section>
        ))}
        <p className="text-center text-muted">Still stuck? <a href={`${REPO}/issues`} target="_blank" rel="noreferrer" className="font-bold text-accent underline">Report a problem on GitHub</a>. Please don’t attach private photos, because reports are public.</p>
      </div>
      <Invite title="Ready to try it?" />
    </Site>
  )
}
