import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Figure from '../components/Figure';
import download from '../data/homecoming-download';

const REPO = 'https://github.com/benshi34/homecoming';

function Homecoming() {
  const publicUrl = process.env.PUBLIC_URL;

  // Links here come from far down long posts.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <main className="content">
      <Link to="/" className="back-link">← Back home</Link>

      <header className="homecoming-hero">
        <img className="homecoming-icon" src={`${publicUrl}/images/homecoming/icon.svg`} alt="" />
        <h1 className="homecoming-title">Homecoming</h1>
        <p className="homecoming-tagline">
          An open-source Mac app that gathers your entire digital footprint into
          one place, so you can explore it or train on it.
        </p>
        {download.url ? (
          <a className="homecoming-button" href={download.url}>Download for Mac</a>
        ) : (
          <a className="homecoming-button" href={`${REPO}#install`} target="_blank" rel="noopener noreferrer">
            Install from GitHub
          </a>
        )}
        <p className="homecoming-needs">For Macs with Apple silicon (M1 or later)</p>
      </header>

      <Figure
        src={`${publicUrl}/images/homecoming/explore.jpg`}
        alt="Homecoming's Explore page with a Your Year card for 2025, an On This Day photo collage, and a Your People list"
        variant="screenshot"
      />

      {download.url && (
        <section className="post-body">
          <h2>Installing it</h2>
          <ol>
            <li>Open the download and drag Homecoming into Applications.</li>
            {!download.notarized && (
              <li>
                Open Homecoming. macOS will block it the first time, so go to
                System Settings → Privacy &amp; Security, scroll down, and click{' '}
                <strong>Open Anyway</strong>.
              </li>
            )}
            <li>
              Turn on Full Disk Access when Homecoming asks, then quit and
              reopen it.
            </li>
          </ol>
        </section>
      )}

      <nav className="homecoming-links" aria-label="More about Homecoming">
        <Link to="/blog/homecoming">About Homecoming</Link>
        <Link to="/blog/temporal-user-models">Temporal User Models</Link>
        <a href={REPO} target="_blank" rel="noopener noreferrer">Code@GitHub</a>
      </nav>
    </main>
  );
}

export default Homecoming;
