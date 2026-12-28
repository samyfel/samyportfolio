// Newest first. A project with a `story` gets its own page at /projects/<slug>;
// without one, its row on the landing page links straight to `href`.
// story: [{ text: 'Paragraphs, split by a blank line', pictures: [{ file, alt }] }]
// Pictures live in src/assets/projects/<slug>/.
export const PROJECTS = [
    {
        slug: 'burracount',
        name: 'Burracount',
        line: 'Reads Burraco cards from a photo and counts the points.',
        href: 'https://burracount.app',
        link: 'burracount.app',
        story: [],
    },
];
