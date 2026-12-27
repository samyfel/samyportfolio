import LifePaths from './LifePaths';

/** What the AF in the logo stands for, in Samy's words, over the paths that end at it. */
const AmorFati = () => (
    <section className="bg-paper px-4 pb-20 pt-24 sm:px-10 sm:pb-32 sm:pt-36">
        <div className="mx-auto grid max-w-5xl gap-x-16 gap-y-8 md:grid-cols-2">
            <div>
                <h2 className="font-serif text-[clamp(52px,15vw,64px)] italic leading-none text-ink md:text-7xl">
                    Amor Fati
                </h2>
                <p className="mt-3 font-mono text-sm text-ink-muted">Latin for &ldquo;love of fate&rdquo;</p>
            </div>
            <div className="max-w-[24em] space-y-4 font-serif text-xl leading-snug text-ink sm:text-2xl">
                <p>Everything happens the way it&apos;s supposed to happen.</p>
                <p>There is something to be learned from every experience.</p>
                <p>You can make every choice be the right choice.</p>
            </div>
        </div>
        <div className="mt-10 sm:mt-16">
            <LifePaths />
        </div>
    </section>
);

export default AmorFati;
