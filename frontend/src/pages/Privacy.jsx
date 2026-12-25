import Site, { PageTitle } from '../components/Site'

const sections = [
  ['What happens to your photo', 'Your photo is uploaded to the computer that runs RestorAI and processed there. It is not sent to an outside AI service, and RestorAI does not use it to train AI.'],
  ['How long it is kept', 'Your photo and its results stay on that computer until you choose “Delete photo”, or an administrator deletes them. Deleting is permanent.'],
  ['Who can see it', 'Each photo has a long, random web address. Anyone who has the address can open the photo, so only share it with people you trust. Administrators don’t see photos in their dashboard, but whoever runs the computer can reach the files stored on it.'],
  ['What we record', 'To keep things working, RestorAI records when photos are uploaded, their size, the options chosen, how long each step took, and any errors. It does not record your name, or the photo’s file name. Logs and timings are deleted after 14 days, unless the administrator changes this. The record of each photo is kept until the photo is deleted.'],
  ['Cookies and tracking', 'RestorAI sets no cookies and has no advertising or outside analytics.'],
]

export default function Privacy() {
  return (
    <Site>
      <PageTitle title="Your photos are yours">What RestorAI does with them, in plain words.</PageTitle>
      <div className="card mx-auto mb-24 max-w-3xl space-y-8 p-7 sm:p-10 max-sm:mx-4">
        {sections.map(([title, text]) => <section key={title}><h2 className="text-xl font-extrabold">{title}</h2><p className="mt-2 leading-relaxed text-muted">{text}</p></section>)}
      </div>
    </Site>
  )
}
