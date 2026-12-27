// Which photos sit behind the landing page, by the visitor's local time of day.
// `wide` is for landscape screens, `tall` for phones. File names must be in photos.js.
const HERO_PHOTOS = {
    morning: {
        wide: ['Samy2_15_edit.jpg', 'Samy2_19_edit.jpg', 'Y42381007814-R1-E017.jpg', 'Y42381007814-R1-E024.jpg', 'Y42381007814-R1-E020.jpg'],
        tall: ['Y42381007814-R1-E026.jpg', 'Y42381007814-R1-E019.jpg', 'Y42381007814-R1-E023.jpg', 'IMG_032.jpg'],
    },
    day: {
        wide: ['sicily_drive.jpg', 'Y36566004350-R1-070-33A.jpg', 'Y36566004351-R1-045-21.jpg', 'Y36566004350-R1-042-19A-Edit.jpg', 'Y36566004350-R1-046-21A.jpg', 'a1.jpg'],
        tall: ['Samy2_34.jpg', 'Samy2_1_edit.jpg', 'IMG_025.jpg', 'a5.jpg', 'a7.jpg'],
    },
    evening: {
        wide: ['Samy2_5_edit.jpg', 'sicily_kids.jpg', 'sicily_architecture.jpg'],
        tall: ['Samy2_4.jpg', 'IMG_032.jpg', 'IMG_018.jpg', 'Samy2_36.jpg'],
    },
    night: {
        wide: ['Samy1_3.jpg', 'Samy1_5.jpg', 'a3.jpg', '18.jpg'],
        tall: ['Samy1_6.jpg', 'Samy1_4.jpg', 'Samy1_7.jpg', 'IMG_019.jpg', 'Y42381007814-R1-E033.jpg'],
    },
};

export const timeOfDay = (hour) => {
    if (hour >= 5 && hour < 10) return 'morning';
    if (hour >= 10 && hour < 17) return 'day';
    if (hour >= 17 && hour < 21) return 'evening';
    return 'night';
};

export const heroPhotoFiles = (hour, wide) => HERO_PHOTOS[timeOfDay(hour)][wide ? 'wide' : 'tall'];
