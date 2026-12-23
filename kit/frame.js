// What kind of window this is. Pure: sizes in CSS pixels go in.
//   tall   a phone held upright, a tablet: one column, tabs at the bottom
//   side   a phone on its side: low and wide, tabs on the left, answers on the right
//   wide   a computer: tabs in the top line
// `keys`: the phone's own keyboard is open, so tabs and the top line make room.
export const frameOf = ({ width, height, full = height, typing = false }) => {
  const shape = width >= 900 && height >= 560 ? 'wide' : width > height * 1.2 && height < 560 && !(typing && height < full * 0.8 && width < 560) ? 'side' : 'tall';
  return { shape, keys: typing && height < full * 0.8, width, height };
};
