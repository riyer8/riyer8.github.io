import React from "react";
import { useTheme } from "../../components/ThemeContext/ThemeContext";
import { SITE } from "../../seo/siteMetadata";
import {
  formatPageTitle,
  makeBreadcrumbSchema,
  personSchema,
  usePageMetadata,
  websiteSchema,
} from "../../seo/pageMetadata";
import BackHomeLink from "../../components/Navigation/BackHomeLink";
import EmailCopy from "../../components/EmailCopy/EmailCopy";
import NotesSection from "./principles/NotesSection";
import AboutCarousel from "./carousel/AboutCarousel";
import "./AboutPage.css";

const PAGE_TITLE = formatPageTitle("about");
const ABOUT_SCHEMA = [
  websiteSchema,
  personSchema,
  {
    "@type": "ProfilePage",
    "@id": `${SITE.url}/ramya/#profile`,
    url: `${SITE.url}/ramya/`,
    name: "About Ramya Iyer",
    mainEntity: { "@id": `${SITE.url}/#person` },
    isPartOf: { "@id": `${SITE.url}/#website` },
  },
  makeBreadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "About Ramya Iyer", path: "/ramya" },
  ]),
];

const AboutPage = () => {
  const { theme } = useTheme();
  usePageMetadata({
    title: PAGE_TITLE,
    description: SITE.aboutDescription,
    pathname: "/ramya",
    type: "profile",
    schema: ABOUT_SCHEMA,
  });

  return (
    <div
      className="about-page"
      style={{
        color: theme.colors.text,
        "--about-text": theme.colors.text,
        "--about-muted": theme.colors.textSecondary,
        "--about-accent": theme.colors.accent,
        "--about-accent-text": theme.colors.accentText,
        "--about-shadow": theme.isDarkMode
          ? "0 1px 12px rgba(0, 0, 0, 0.5)"
          : "none",
      }}
    >
      <main className="about-page__content">
        <BackHomeLink className="about-page__home-link" />

        <section className="about-page__hero" aria-label="About Ramya">
          <aside className="about-page__aside" aria-label="Photos">
            <AboutCarousel />

          </aside>

          <div className="about-page__intro">
            <h1 className="about-page__title" style={{ color: theme.colors.text }}>
              Hi, I&apos;m{" "}
              <span className="about-page__title-name">Ramya</span>.
            </h1>

            <div className="about-page__body">
              <p>
                I&apos;ve always found it a little unrealistic to define who I am in a
                few sentences. It would probably be updated every other day anyway.
              </p>

              <p className="about-page__note">
                That said, here&apos;s my best attempt today.
              </p>

              <p>
                I&apos;m a recent Stanford graduate in my early twenties, now living in San Francisco.
                A lot of my days revolve around building AI safety evals, and on the side I'm usually
                pondering research questions about how people and AI influence each other.
                That's the analytical side of me.
              </p>

              <p>
                I also spend a lot of time returning to old interests and trying new ones.
                Right now, I'm learning piano from scratch, something I've been incredibly excited about since taking a music theory class in college.
                I love Strava-ing my hikes, discovering new restaurants, and reading new books.
              </p>

              <p>
                I&apos;m fascinated by people, so I love thinking and talking about psychology, philosophy, history, daydreaming, and how society works.
                I sometimes write about these things on my{" "}
                <a
                  href="https://ramyai.substack.com"
                  className="about-page__email"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Substack
                </a>{" "}
                too.
              </p>

              <p>
                If any of this resonates with you, I'd love to chat!
                You can email me at{" "}
                <EmailCopy className="about-page__email" />.
              </p>

              <p className="about-page__note about-page__note--footer">
                Even this will probably be updated soon. ✨
              </p>
            </div>
          </div>
        </section>
      </main>

      <section className="about-page__principles" aria-label="Life advice notes">
        <NotesSection />
      </section>
    </div>
  );
};

export default AboutPage;
