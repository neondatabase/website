import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ImageResponse } from 'next/og';

import { EXAMPLE_SERVICES } from 'constants/examples';
import { getExamples } from 'utils/examples';

export const dynamicParams = false;

export function generateStaticParams() {
  return getExamples().map(({ slug }) => ({ slug }));
}

const assets = Promise.all([
  readFile(join(process.cwd(), 'src', 'fonts', 'geist-mono', 'GeistMono-Regular.ttf')),
  readFile(join(process.cwd(), 'src', 'fonts', 'inter', 'Inter-Regular.ttf')),
  readFile(join(process.cwd(), 'public', 'images', 'og-image', 'logo.png')),
  readFile(join(process.cwd(), 'public', 'images', 'og-image', 'docs-background.jpg')),
]);

const LONG_TITLE_LENGTH = 48;

const toDataUri = (buffer, contentType) =>
  `data:${contentType};base64,${Buffer.from(buffer).toString('base64')}`;

export async function GET(request, { params }) {
  const { slug } = await params;
  const example = getExamples().find((item) => item.slug === slug);
  if (!example) return new Response('Not found', { status: 404 });

  try {
    const [fontDataMono, fontDataInter, logoBuffer, backgroundBuffer] = await assets;

    return new ImageResponse(
      <div
        style={{
          position: 'relative',
          backgroundColor: '#0A0B0D',
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          padding: '56px 64px 64px',
        }}
      >
        <img
          width={1200}
          height={630}
          src={toDataUri(backgroundBuffer, 'image/jpeg')}
          style={{ position: 'absolute', top: 0, left: 0 }}
          alt=""
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <img width={171} height={48} src={toDataUri(logoBuffer, 'image/png')} alt="" />
          <div
            style={{
              fontFamily: 'Geist Mono',
              fontSize: 22,
              letterSpacing: '0.02em',
              color: '#797D86',
              marginTop: 4,
            }}
          >
            / Examples
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto', maxWidth: 960 }}>
          <div
            style={{
              fontFamily: 'Geist Mono',
              fontSize: 22,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: '#00E599',
              marginBottom: 24,
            }}
          >
            {example.name}
          </div>
          <div
            style={{
              display: '-webkit-box',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: 3,
              fontFamily: 'Inter',
              fontSize: example.title.length > LONG_TITLE_LENGTH ? 56 : 68,
              lineHeight: 1.1,
              letterSpacing: '-0.04em',
              color: 'white',
              textWrap: 'pretty',
            }}
          >
            {example.title}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 36 }}>
            {example.services.map((id) => (
              <div
                key={id}
                style={{
                  display: 'flex',
                  padding: '10px 16px',
                  border: '1px solid #303236',
                  backgroundColor: '#0A0B0D',
                  fontFamily: 'Geist Mono',
                  fontSize: 20,
                  color: '#C9CBCF',
                }}
              >
                {EXAMPLE_SERVICES[id].shortLabel}
              </div>
            ))}
          </div>
        </div>
      </div>,
      {
        width: 1200,
        height: 630,
        fonts: [
          { name: 'Geist Mono', data: fontDataMono, style: 'normal', weight: 400 },
          { name: 'Inter', data: fontDataInter, style: 'normal', weight: 400 },
        ],
      }
    );
  } catch (e) {
    console.log(`${e.message}`);
    return new Response(`Failed to generate the image`, { status: 500 });
  }
}
