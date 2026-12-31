// What is painted on the wall charts, for everybody who cannot see them, and where the single figures are.

/** From left to right and from top to bottom, in hundredths of the chart. */
export type Box = readonly [left: number, right: number, top: number, bottom: number];
interface Chart {
  title: string;
  all: string;
  figures: Record<number, { box: Box; text: string }>;
}

export const CHARTS: Record<string, Chart> = {
  moon: {
    title: 'The moon',
    all: 'Wall chart: the moon at eight places around the earth, the shadow of the earth, and the moon as one sees it with binoculars.',
    figures: {
      1: {
        box: [0, 100, 2.5, 58],
        text: 'The sun at the left edge. Around the earth the moon stands at eight places, and at each of them half of it is lit.',
      },
      2: {
        box: [57, 97, 62, 92],
        text: 'Sun, earth and moon in one line. Behind the earth is a dark cone, and the moon is inside it and red.',
      },
      3: { box: [3, 57, 59, 94], text: 'The full moon with its dark plains and bright craters.' },
    },
  },
  palm: {
    title: 'The date palm',
    all: 'Wall chart: a date palm with its roots, the soil cut open, and four dates of different age.',
    figures: {
      1: { box: [3, 97, 2.5, 76], text: 'A date palm above and below the ground, with a small one growing at its foot.' },
      2: { box: [3, 97, 77, 95.5], text: 'Four dates in a row: green, yellow, half soft and brown.' },
    },
  },
  electricity: {
    title: 'Electricity at home',
    all: 'Wall chart: a battery, a lamp and a switch in one ring, a cable with three cores, two fuses, and an open plug.',
    figures: {
      1: { box: [8.8, 97, 2.5, 43], text: 'A red wire runs from a battery to a lamp, through a switch and back to the battery.' },
      2: { box: [3, 97, 45, 57.5], text: 'A cable, cut open: brown is live, green and yellow is earth, blue is neutral.' },
      3: { box: [3, 32, 59, 88], text: 'Two fuses of glass. The wire in the left one is whole, in the right one it has melted.' },
      4: { box: [36, 82, 59, 97], text: 'A plug without its lid. The fuse sits between the pin and the brown wire.' },
    },
  },
  patterns: {
    title: 'Star and cross',
    all: 'Wall chart: a star made with compass and ruler in four steps, and a wall of tiles with stars and crosses.',
    figures: {
      1: {
        box: [9.5, 96, 1.5, 45],
        text: 'A circle in eight parts, a square in it, a second square across the first, and the star of eight points that both make.',
      },
      2: { box: [4, 96, 46.5, 95.5], text: 'Tiles: white stars with painted leaves, and turquoise crosses between them.' },
    },
  },
  bread: {
    title: 'Bread',
    all: 'Wall chart: a loaf cut open, yeast under the microscope, three jars with rising dough, a thermometer, and three ears of wheat.',
    figures: {
      1: { box: [3, 97, 2, 33], text: 'Half a loaf. Under the dark crust the crumb is full of holes, small and large ones.' },
      2: { box: [3, 41.9, 38.5, 70.5], text: 'Yeast cells in a round field of view. One of them has a small bud.' },
      3: {
        box: [3, 72, 76.8, 95.5],
        text: 'Three jars with a red mark. The dough stands at the mark, then above it, then at the rim.',
      },
      4: { box: [76, 97, 35, 82], text: 'A thermometer from 0 to 60 degrees with a coloured scale next to it.' },
    },
  },
  sound: {
    title: 'Strings and sound',
    all: 'Wall chart: one string that moves in five ways, an oud from the front and from the back, and pushes in the air.',
    figures: {
      1: {
        box: [3, 97, 3, 33],
        text: 'Five strings between two blocks. They swing as a whole, in two halves, in three, four and five parts.',
      },
      2: {
        box: [20, 97, 33, 86],
        text: 'An oud from the front, with its rose and its bridge, and from the back, with its striped belly.',
      },
      3: {
        box: [3, 98, 84.5, 96],
        text: 'Four bands of thin slices of air, which crowd together in some places. High has many of these places, low has few.',
      },
    },
  },
};
