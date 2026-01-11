/**
 * Script to generate test fixture images for the view-image package.
 *
 * @remarks
 * Run this script with: npx ts-node test/fixtures/generate-fixtures.ts
 * This creates test images of various formats and sizes for unit testing.
 */
import sharp from 'sharp';
import * as path from 'path';

const FIXTURES_DIR = __dirname;

/**
 * Generates all test fixture images.
 */
async function generateFixtures(): Promise<void> {
  // 100x100 test images in various formats
  const smallImage = await sharp({
    create: {
      width: 100,
      height: 100,
      channels: 3,
      background: { r: 66, g: 135, b: 245 }, // Blue color
    },
  })
    .png()
    .toBuffer();

  // Save as PNG
  await sharp(smallImage).png().toFile(path.join(FIXTURES_DIR, 'test-image.png'));

  // Save as JPEG
  await sharp(smallImage).jpeg({ quality: 90 }).toFile(path.join(FIXTURES_DIR, 'test-image.jpg'));

  // Save as WebP
  await sharp(smallImage).webp().toFile(path.join(FIXTURES_DIR, 'test-image.webp'));

  // Save as GIF
  await sharp(smallImage).gif().toFile(path.join(FIXTURES_DIR, 'test-image.gif'));

  // Transparent PNG (100x100 with alpha)
  const transparentImage = await sharp({
    create: {
      width: 100,
      height: 100,
      channels: 4,
      background: { r: 66, g: 135, b: 245, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();
  await sharp(transparentImage).png().toFile(path.join(FIXTURES_DIR, 'transparent.png'));

  // Large image (1920x1080)
  const largeImage = await sharp({
    create: {
      width: 1920,
      height: 1080,
      channels: 3,
      background: { r: 245, g: 166, b: 35 }, // Orange color
    },
  })
    .png()
    .toBuffer();
  await sharp(largeImage).png().toFile(path.join(FIXTURES_DIR, 'large-image.png'));

  // Corrupted PNG (invalid data)
  const fs = await import('fs');
  fs.writeFileSync(path.join(FIXTURES_DIR, 'corrupted.png'), Buffer.from('PNG corrupted data here'));

  // eslint-disable-next-line no-console
  console.log('Test fixtures generated successfully!');
}

generateFixtures().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to generate fixtures:', err);
  process.exit(1);
});
