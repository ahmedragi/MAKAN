import { Link } from 'react-router-dom';
import useTitle from '../lib/useTitle';

export default function NotFoundPage() {
  useTitle('Page not found');
  return (
    <div className="container page-body">
      <div className="empty-state">
        <h1 className="page-title">This page doesn't exist</h1>
        <p>The link may be old, or the listing may have been removed.</p>
        <Link to="/search" className="btn btn-primary">Browse stays</Link>
      </div>
    </div>
  );
}
