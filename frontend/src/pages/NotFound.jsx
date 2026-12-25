import { Link } from 'react-router-dom'
import Site, { PageTitle } from '../components/Site'

export default function NotFound() {
  return <Site><PageTitle title="This page is missing from the album">The address may be mistyped, or the page may have moved.</PageTitle>
    <div className="pb-24 text-center"><Link to="/" className="btn btn-primary px-7 py-3.5 text-base">Go to the home page</Link></div></Site>
}
