import type { Metadata } from 'next';
import Image from 'next/image';
import avatar from '../assets/avatar.jpg';
import { CompactHeader } from '../components/CompactHeader';
import { Journey } from '../components/Journey';
import { heroAt, labProjects, skills, stations } from '../content/content';
import styles from './PortfolioPage.module.css';

export const generateMetadata = (): Metadata => {
  const { profile } = heroAt(new Date());
  return {
    title: `${profile.name} — ${profile.headline}`,
    description: `${profile.tagline} ${profile.subline}`,
  };
};

const PortfolioPage = () => {
  const { profile, heroStats } = heroAt(new Date());
  return (
    <div className={styles.page} id="top">
      <header className={styles.hero}>
        <CompactHeader
          name={profile.name}
          role={profile.headline}
          avatar={avatar}
          items={[
            { label: 'Journey', href: '#journey' },
            { label: 'Applied AI', href: '#lab' },
            { label: 'Toolbox', href: '#toolbox' },
            { label: 'Contact', href: '#contact' },
          ]}
        />
        <div className={styles.intro}>
          <Image
            className={styles.portrait}
            src={avatar}
            alt={`Portrait of ${profile.name}`}
            width={80}
            height={80}
            priority
          />
          <p className={styles.eyebrow}>
            {profile.name} · {profile.headline}
          </p>
        </div>
        <h1 className={styles.heroTitle}>
          <span className={styles.highlight}>{profile.tagline}</span>
        </h1>
        <p className={styles.subline}>{profile.subline}</p>
        <ul className={styles.heroStats}>
          {heroStats.map((stat) => (
            <li key={stat.label}>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </li>
          ))}
        </ul>
        <a className={styles.scrollCue} href="#journey">
          Follow the journey <span aria-hidden="true">↓</span>
        </a>
      </header>

      <main>
        <section id="journey" aria-labelledby="journey-title">
          <div className={styles.journeyHead}>
            <h2 id="journey-title" className={styles.sectionTitle}>
              The journey so far
            </h2>
            <p className={styles.sectionLead}>
              Scroll or swipe sideways: latest first, back to where it began in
              Kerala. Figures are my own reported numbers and have not been
              independently audited. Where I contributed to a team result rather
              than owning it, the note says so.
            </p>
          </div>
          <Journey stations={stations} />
        </section>

        <section
          id="lab"
          className={`${styles.section} ${styles.lab}`}
          aria-labelledby="lab-title"
        >
          <h2 id="lab-title" className={styles.sectionTitle}>
            Off the clock: applied AI
          </h2>
          <p className={styles.sectionLead}>
            TypeScript-native AI infrastructure — built in the open, with the
            trade-offs written down.
          </p>
          <ul className={styles.labGrid}>
            {labProjects.map((project) => (
              <li key={project.name} className={styles.labCard}>
                <h3>
                  {project.href ? (
                    <a href={project.href} target="_blank" rel="noreferrer">
                      {project.name} <span aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    project.name
                  )}
                </h3>
                <p>{project.blurb}</p>
                <ul className={styles.tags}>
                  {project.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <a className={styles.labLink} href="/lab">
            Try the live demos <span aria-hidden="true">→</span>
          </a>
        </section>

        <section
          id="toolbox"
          className={styles.section}
          aria-labelledby="stack-title"
        >
          <h2 id="stack-title" className={styles.sectionTitle}>
            Toolbox
          </h2>
          <ul className={styles.skills}>
            {skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        </section>
      </main>

      <footer id="contact" className={styles.contact}>
        <h2>Let’s talk.</h2>
        <p>{profile.location}</p>
        <p>{profile.recognition}</p>
        <nav className={styles.contactLinks} aria-label="Contact">
          <a href={profile.links.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
          <a href={profile.links.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={profile.links.npm} target="_blank" rel="noreferrer">
            npm
          </a>
        </nav>
      </footer>
    </div>
  );
};

export default PortfolioPage;
