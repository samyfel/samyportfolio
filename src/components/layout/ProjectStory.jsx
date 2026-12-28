import { useCallback, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { PROJECTS } from '../../data/projects';
import PageMeta from './PageMeta';
import PhotoLightbox from './PhotoLightbox';

const images = import.meta.glob('../../assets/projects/*/*.jpg', { eager: true });

/** One project's story: short texts, each followed by its pictures. */
const ProjectStory = () => {
    const { slug } = useParams();
    const project = PROJECTS.find((p) => p.slug === slug && p.story.length);
    const [expanded, setExpanded] = useState(null);
    const collapse = useCallback(() => setExpanded(null), []);

    const pictures = useMemo(
        () =>
            (project?.story ?? []).flatMap((part) =>
                part.pictures.map((picture) => ({
                    ...picture,
                    src: images[`../../assets/projects/${slug}/${picture.file}`]?.default,
                })),
            ),
        [project, slug],
    );

    if (!project) return <Navigate to="/#projects" replace />;

    return (
        <article className="bg-paper px-4 pb-24 pt-28 sm:px-10 sm:pt-36">
            <PageMeta
                title={`${project.name} — Samy Fallah`}
                description={project.line}
                path={`/projects/${project.slug}`}
            />
            <div className="mx-auto max-w-2xl">
                <Link to="/#projects" className="inline-block py-3 font-mono text-[13px] text-ink-muted hover:text-signal">
                    ← projects
                </Link>
                <h1 className="mt-2 font-serif text-5xl text-ink sm:text-6xl">{project.name}</h1>
                <p className="mt-4 text-base text-ink-muted">{project.line}</p>
                <a
                    href={project.href}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block py-3 font-mono text-[13px] text-signal hover:underline"
                >
                    {project.link} ↗
                </a>

                {project.story.map((part, i) => (
                    <section key={i} className="mt-14">
                        {part.text.map((paragraph) => (
                            <p key={paragraph} className="mt-4 font-serif text-lg leading-relaxed text-ink sm:text-xl sm:leading-relaxed">
                                {paragraph}
                            </p>
                        ))}
                        <div className={`mt-7 grid gap-4 ${part.pictures.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                            {part.pictures.map(({ file, size }) => {
                                const at = pictures.findIndex((picture) => picture.file === file);
                                return (
                                    <button
                                        key={file}
                                        type="button"
                                        onClick={() => setExpanded(at)}
                                        aria-label={`Expand picture: ${pictures[at].alt}`}
                                        className="block w-full cursor-zoom-in"
                                    >
                                        <img
                                            src={pictures[at].src}
                                            alt={pictures[at].alt}
                                            width={size[0]}
                                            height={size[1]}
                                            loading={at > 0 ? 'lazy' : undefined}
                                            className="h-auto w-full rounded-sm border border-ink/10"
                                        />
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                ))}

                <a
                    href={project.href}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-14 inline-flex min-h-12 items-center bg-ink px-7 font-mono text-[15px] text-paper transition-colors hover:bg-signal"
                >
                    try {project.link} ↗
                </a>
            </div>
            <PhotoLightbox items={pictures} index={expanded} onChange={setExpanded} onClose={collapse} />
        </article>
    );
};

export default ProjectStory;
