export function recognizeOpening(fen, data) {
  const key = fen.split(/\s+/).slice(0,4).join(' ');
  const item = data[key];
  return item ? {eco:item[0],name:item[1]} : null;
}
