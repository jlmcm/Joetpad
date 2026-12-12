const pngSignature = Buffer.from([137,80,78,71,13,10,26,10]);

async function copyPng(png, {clipboard, ClipboardItem}) {
  if (!(png instanceof Uint8Array) || png.byteLength > 128 * 1024 * 1024 ||
      !Buffer.from(png.buffer, png.byteOffset, png.byteLength).subarray(0,8).equals(pngSignature)) {
    throw Error('Invalid clipboard image.');
  }

  const image = new Blob([png], {type:'image/png'});
  await clipboard.write([new ClipboardItem({'image/png':image})]);
}

module.exports = {copyPng};
