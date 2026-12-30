import { checkFiles } from './attachment-rules';

const MB = 1024 * 1024;

function file(name: string, size = 10): File {
  const result = new File(['x'], name);
  Object.defineProperty(result, 'size', { value: size });

  return result;
}

describe('checkFiles', () => {
  it('leaves out files the API would refuse and says why', () => {
    const { accepted, problems } = checkFiles(
      [file('Guide.PDF'), file('photos.zip'), file('empty.png', 0), file('big.pptx', 26 * MB)],
      [],
    );

    expect(accepted.map(({ name }) => name)).toEqual(['Guide.PDF']);
    expect(problems).toEqual([
      "photos.zip: this kind of file can't be attached.",
      'empty.png: the file is empty.',
      'big.pptx: files can be up to 25 MB.',
    ]);
  });

  it('counts what is attached already, except failed uploads', () => {
    const attached = [
      { sizeBytes: 15 * MB, status: 'Uploaded' as const },
      { sizeBytes: 15 * MB, status: 'Failed' as const },
    ];
    const { accepted, problems } = checkFiles(
      [file('a.pdf', 6 * MB), file('b.pdf', 6 * MB)],
      attached,
    );

    expect(accepted.map(({ name }) => name)).toEqual(['a.pdf']);
    expect(problems).toEqual(['b.pdf: attachments can total up to 25 MB.']);
  });
});
