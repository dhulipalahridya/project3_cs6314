import { Link } from 'react-router';
export default function SearchPage() { return <section className="welcome-view"><p className="eyebrow">PhotoSharing</p><h1>Explore the community</h1><p>Select a person from the sidebar to view their profile, photos, and conversation.</p><Link className="button-link" to="/users">Browse people</Link></section>; }
