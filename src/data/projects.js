// Newest first. A project with a `story` gets its own page at /projects/<slug>;
// without one, its row on the landing page links straight to `href`.
// Pictures live in src/assets/projects/<slug>/. `size` is the file's width and height,
// so the page keeps their place while they load. Two pictures in a part sit side by side.
export const PROJECTS = [
    {
        slug: 'burracount',
        name: 'Burracount',
        line: 'Reads Burraco cards from a photo and counts the points.',
        href: 'https://burracount.app',
        link: 'burracount.app',
        story: [
            {
                text: [
                    'In my Italian family, clearing the holiday table means making room for Burraco, a card game we play in pairs. You lay down sets and runs, and 7+ cards together make a burraco.',
                    'This year I made my family an app for the part that comes next: counting the points.',
                ],
                pictures: [
                    { file: '1-table-scored.jpg', size: [1440, 1800], alt: 'Three columns of cards on a wooden table, outlined and scored 190, 165 and 180: one photo, 22 cards, 535 points' },
                ],
            },
            {
                text: [
                    'I photographed two decks, a Bee and a Dal Negro, and cut out each card digitally.',
                    'On a real table, most of a card is tucked under another one. So I taught the reader to look for the bit a player can still see: the rank and suit in the corner.',
                ],
                pictures: [
                    { file: '2a-cutouts.jpg', size: [1440, 1800], alt: 'Nine cards cut out of photos, with yellow boxes around the rank and suit in their corners' },
                    { file: '2b-what-the-reader-looks-for.jpg', size: [1440, 1800], alt: 'The same table darkened, with only the 52 card corners the reader found lit up' },
                ],
            },
            {
                text: [
                    "I didn't deal 8,000 hands. I wrote a script to do it.",
                    'It put the card cutouts on 280 different surfaces, changed the lighting and added clutter like glasses and pens. Since the script placed each card, I knew exactly what was in every training image.',
                ],
                pictures: [
                    { file: '3-practice-tables.jpg', size: [1440, 1800], alt: 'Six computer-made tables with cards on different patterns and lighting, titled: None of these tables exist' },
                ],
            },
            {
                text: [
                    "I used those images to train YOLO, a model that spots objects in photos, then tested it on 42 real table photos it hadn't trained on.",
                    'One very Italian milestone: the new reader could finally recognize the jolly in the Dal Negro deck. Same photo, old reader and new 🃏',
                ],
                pictures: [
                    { file: '4-old-reader-new-reader.jpg', size: [1440, 1800], alt: 'The same run of hearts read twice: the old reader misses the jolly, the new reader finds it' },
                ],
            },
            {
                text: [
                    'To run on a phone, the model is exported to ONNX and works right in the browser.',
                    'It spots card corners. Geometry groups them into sets and runs. Then ordinary code applies the Burraco scoring rules.',
                    'And you can fix a misread before it counts.',
                ],
                pictures: [
                    { file: '5-photo-to-points.jpg', size: [1440, 1283], alt: 'Four steps: take a photo, spot the corners, group them into melds, count the points for a total of 165' },
                ],
            },
            {
                text: [
                    'Now, before anyone sweeps up the cards, you can snap a photo, check the hand and save the score.',
                    "I built Burracount for our holiday table, and I'd love to hear how it does at yours. If it gets a card wrong, tell me which one 🃏",
                ],
                pictures: [
                    { file: '6-in-the-app.jpg', size: [1440, 1080], alt: 'Three screens of the app: it finds the cards, adds them up and flags a missed card' },
                ],
            },
        ],
    },
];
