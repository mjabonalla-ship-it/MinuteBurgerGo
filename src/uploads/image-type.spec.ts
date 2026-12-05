import { imageType } from './image-type.js';

const bytes = (...b: number[]) => Buffer.from([...b, ...new Array(16).fill(0)]);

describe('imageType', () => {
  it('reads the file signature, not the name or the claimed type', () => {
    expect(
      imageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
    ).toBe('png');
    expect(imageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpg');
    expect(
      imageType(
        Buffer.concat([
          Buffer.from('RIFF'),
          Buffer.alloc(4),
          Buffer.from('WEBPVP8 '),
        ]),
      ),
    ).toBe('webp');
  });

  it('rejects anything else', () => {
    expect(imageType(Buffer.from('<?php echo 1; ?>'))).toBeNull();
    expect(imageType(Buffer.from('GIF89a......'))).toBeNull();
    expect(imageType(Buffer.from('RIFF....AVI LIST'))).toBeNull();
    expect(imageType(Buffer.alloc(0))).toBeNull();
  });
});
