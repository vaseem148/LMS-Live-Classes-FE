/**
 * Moves places on a line apart, until each has this much room, and none of them further than it has to be. They come in order,
 * and if there are too many for the line, all of them get less room.
 */
export function spread(places: number[], room: number, long: number): number[] {
  const step = Math.min(room, long / Math.max(1, places.length - 1));
  // Without the room that they need, the places only have to stay in order. Where they do not, the neighbours meet halfway.
  const groups: [place: number, many: number][] = [];
  places.forEach((at, i) => {
    let [place, many] = [at - i * step, 1];
    while (groups.length && groups.at(-1)![0] > place) {
      const [other, count] = groups.pop()!;
      [place, many] = [(place * many + other * count) / (many + count), many + count];
    }
    groups.push([place, many]);
  });
  const last = long - (places.length - 1) * step;
  return groups
    .flatMap(([place, many]) => new Array<number>(many).fill(Math.max(0, Math.min(last, place))))
    .map((place, i) => place + i * step);
}
