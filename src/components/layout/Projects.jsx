import { Link } from 'react-router-dom';
import { PROJECTS } from '../../data/projects';

const rowClass =
    'group flex flex-col gap-x-10 gap-y-2 border-t border-ink/15 py-7 sm:flex-row sm:items-baseline sm:justify-between';

/** The projects on the landing page, one row each. */
const Projects = () => (
    <section id="projects" className="scroll-mt-12 bg-paper px-4 pt-20 sm:px-10 sm:pt-28">
        <div className="mx-auto max-w-5xl">
            <h2 className="mb-8 font-serif text-4xl text-ink sm:text-5xl">Projects</h2>
            <ul className="border-b border-ink/15">
                {PROJECTS.map((project) => {
                    const row = (
                        <>
                            <span>
                                <span className="block font-serif text-2xl text-ink transition-colors group-hover:text-signal sm:text-3xl">
                                    {project.name}
                                </span>
                                <span className="mt-1 block text-[15px] leading-relaxed text-ink-muted">{project.line}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[13px] text-signal">
                                {project.story.length ? 'how it was made →' : `${project.link} ↗`}
                            </span>
                        </>
                    );
                    return (
                        <li key={project.slug}>
                            {project.story.length ? (
                                <Link to={`/projects/${project.slug}`} className={rowClass}>{row}</Link>
                            ) : (
                                <a href={project.href} target="_blank" rel="noreferrer" className={rowClass}>{row}</a>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    </section>
);

export default Projects;
