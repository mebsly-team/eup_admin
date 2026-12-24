import { Helmet } from 'react-helmet-async';
import { useRef, useState, useEffect, ReactNode } from 'react';

import Box from '@mui/material/Box';

import { IMAGE_FOLDER_PATH } from 'src/config-global';

import { IHomeMessage } from 'src/types/home-message';

// The pop-up as the webshop draws it: keep it alike with eup_fe,
// src/page-sections/home-message (styles.ts and HomeMessage.tsx).

const SHOP_COLORS = {
  kooptop: { accent: '#D91F33', tint: '#FCE9EC' },
  europowerbv: { accent: 'rgb(22, 9, 76)', tint: '#EAE6F8' },
};
const INK = '#2B3445';
const MUTED = '#4B566B';
const AMBER = '#FFCD4E';
const GRAY = '#F3F5F9';

type Props = {
  value: Pick<
    IHomeMessage,
    'kind' | 'title' | 'highlight' | 'message' | 'image' | 'image_fit' | 'button_text' | 'button_link'
  >;
  shop: keyof typeof SHOP_COLORS;
  phone: boolean;
};

const fit = (text: string, short: number[], medium: number[], long: number[]) => {
  if (text.length <= 12) return short;
  return text.length <= 26 ? medium : long;
};

export default function HomeMessagePreview({ value, shop, phone }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (frame.current) observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const screen = phone ? { width: 390, height: 760 } : { width: 880, height: 620 };
  const scale = Math.min(width / screen.width, phone ? 0.8 : 1);

  return (
    <Box ref={frame} sx={{ width: 1 }}>
      {/* The webshops' font; the admin itself uses another one. */}
      <Helmet>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700;800&display=swap"
        />
      </Helmet>
      <Box
        sx={{
          mx: 'auto',
          position: 'relative',
          overflow: 'hidden',
          borderRadius: 1.5,
          width: screen.width * scale,
          height: screen.height * scale,
          bgcolor: '#6B7280',
        }}
      >
        <Box
          sx={{
            ...screen,
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
            display: 'flex',
            justifyContent: 'center',
            alignItems: phone ? 'flex-end' : 'center',
            fontFamily: '"Open Sans", sans-serif',
          }}
        >
          <PopUp value={value} shop={shop} phone={phone} />
        </Box>
      </Box>
    </Box>
  );
}

function PopUp({ value, shop, phone }: Props) {
  const { kind, message, image, highlight } = value;
  const title = value.title || 'Titel van de pop-up';
  const { accent, tint } = SHOP_COLORS[shop];
  const at = phone ? 1 : 0;

  const promotion = kind === 'promotion';
  const warning = kind === 'warning';
  const split = promotion && !!image;
  const cover = value.image_fit === 'cover';

  const big = (text: string, size: number, color?: string, heading = false): ReactNode => (
    <Box
      sx={{
        color,
        fontSize: size,
        fontWeight: heading && size <= 34 ? 700 : 800,
        lineHeight: heading && size <= 34 ? 1.2 : 1.03,
        letterSpacing: size > 34 ? '-0.025em' : 'normal',
        overflowWrap: 'break-word',
        textWrap: 'balance',
      }}
    >
      {text}
    </Box>
  );

  const pictureSize = () => {
    if (promotion) return phone ? { height: 210, p: cover ? 0 : '16px' } : { p: cover ? 0 : '28px' };
    if (warning) return { width: phone ? 96 : 150, height: phone ? 96 : 150, p: cover ? 0 : '8px', borderRadius: '8px', flex: 'none' };
    return { height: phone ? 200 : 260, p: cover ? 0 : '20px' };
  };

  const picture = image && (
    <Box
      sx={{
        overflow: 'hidden',
        position: 'relative',
        boxSizing: 'border-box',
        bgcolor: promotion ? tint : GRAY,
        ...pictureSize(),
      }}
    >
      <Box
        component="img"
        alt=""
        src={`${IMAGE_FOLDER_PATH}${image}`}
        sx={{
          width: 1,
          height: 1,
          display: 'block',
          objectFit: cover ? 'cover' : 'contain',
          mixBlendMode: cover ? 'normal' : 'multiply',
          // Out of the flow: the text sets the height, not the photo.
          ...(split &&
            !phone && {
              position: 'absolute',
              inset: cover ? 0 : 28,
              width: cover ? 1 : 'calc(100% - 56px)',
              height: cover ? 1 : 'calc(100% - 56px)',
            }),
        }}
      />
    </Box>
  );

  const fallback = promotion ? 'Sluiten' : 'Begrepen';
  const button = (
    <Box
      sx={{
        px: '28px',
        minHeight: 48,
        mt: warning ? 0 : '12px',
        display: 'flex',
        fontSize: 16,
        fontWeight: 700,
        alignItems: 'center',
        borderRadius: '8px',
        justifyContent: 'center',
        alignSelf: phone ? 'stretch' : 'flex-start',
        color: promotion ? accent : '#fff',
        // eslint-disable-next-line no-nested-ternary
        bgcolor: promotion ? '#fff' : warning ? INK : accent,
      }}
    >
      {value.button_text || (value.button_link ? 'Bekijk meer' : fallback)}
    </Box>
  );

  const words = message && (
    <Box
      sx={{
        fontSize: 16,
        maxWidth: '52ch',
        lineHeight: 1.55,
        whiteSpace: 'pre-line',
        overflowWrap: 'break-word',
        color: promotion ? '#fff' : MUTED,
      }}
    >
      {message}
    </Box>
  );

  const bodyPadding = () => {
    if (!promotion) return phone ? '24px 20px 20px' : '32px 40px 40px';
    if (split) return phone ? '24px 20px 20px' : '56px 40px 40px';
    return phone ? '56px 20px 20px' : '64px 56px 48px';
  };
  const body = (children: ReactNode) => (
    <Box
      sx={{
        minWidth: 0,
        display: 'flex',
        p: bodyPadding(),
        boxSizing: 'border-box',
        flexDirection: 'column',
        justifyContent: 'center',
        // eslint-disable-next-line no-nested-ternary
        gap: warning ? '24px' : promotion ? '16px' : '12px',
      }}
    >
      {children}
    </Box>
  );

  const renderPromotion = () => {
    const titleSize = split
      ? fit(title, [52, 44], [42, 36], [32, 28])
      : fit(title, [80, 48], [60, 40], [44, 32]);
    const highlightSize = split
      ? fit(highlight, [60, 52], [46, 40], [36, 32])
      : fit(highlight, [104, 60], [68, 44], [52, 36]);
    return (
      <>
        {picture}
        {body(
          <>
            {highlight && <Box sx={{ pb: '8px' }}>{big(highlight, highlightSize[at])}</Box>}
            {big(title, highlight ? [26, 22][at] : titleSize[at], undefined, true)}
            {words}
            {button}
          </>
        )}
      </>
    );
  };

  const renderAnnouncement = () => (
    <>
      {picture}
      {!image && (
        <Box sx={{ bgcolor: tint, color: accent, p: phone ? '28px 64px 24px 20px' : '44px 80px 36px 40px' }}>
          {highlight
            ? big(highlight, fit(highlight, [52, 38], [44, 32], [36, 28])[at])
            : big(title, fit(title, [44, 32], [40, 30], [32, 26])[at], undefined, true)}
        </Box>
      )}
      {body(
        <>
          {image && highlight && big(highlight, fit(highlight, [44, 34], [36, 28], [30, 26])[at])}
          {(image || highlight) && big(title, [26, 22][at], undefined, true)}
          {words}
          {button}
        </>
      )}
    </>
  );

  const renderWarning = () => (
    <>
      <Box
        sx={{
          gap: '16px',
          display: 'flex',
          bgcolor: AMBER,
          alignItems: 'center',
          p: phone ? '20px 64px 20px 20px' : '28px 80px 28px 40px',
        }}
      >
        <Box component="svg" viewBox="0 0 48 48" fill="none" sx={{ flex: 'none', width: phone ? 36 : 48 }}>
          <path d="M24 6L44 41H4L24 6Z" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M24 19v11" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="24" cy="35.5" r="2.2" fill={INK} />
        </Box>
        <Box sx={{ minWidth: 0 }}>{big(title, [28, 22][at], undefined, true)}</Box>
      </Box>
      {body(
        <>
          {(image || highlight || message) && (
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: phone ? '16px' : '24px' }}>
              {picture}
              <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
                {highlight && (
                  <Box sx={{ mb: '8px', fontSize: 20, fontWeight: 700, lineHeight: 1.35, overflowWrap: 'break-word' }}>
                    {highlight}
                  </Box>
                )}
                {words}
              </Box>
            </Box>
          )}
          {button}
        </>
      )}
    </>
  );

  // eslint-disable-next-line no-nested-ternary
  const desktopWidth = promotion ? (split ? 800 : 680) : 560;
  const closeOnColor = promotion && !(split && phone);

  return (
    <Box
      sx={{
        overflow: 'hidden',
        position: 'relative',
        width: phone ? 1 : desktopWidth,
        maxHeight: phone ? '88%' : 'calc(100% - 32px)',
        color: promotion ? '#fff' : INK,
        bgcolor: promotion ? accent : '#fff',
        borderRadius: phone ? '16px 16px 0 0' : '16px',
        boxShadow: '0 24px 64px rgba(20, 26, 38, 0.35)',
        ...(split && !phone && { display: 'grid', gridTemplateColumns: '340px minmax(0, 1fr)', minHeight: 440 }),
      }}
    >
      {promotion && renderPromotion()}
      {kind === 'announcement' && renderAnnouncement()}
      {warning && renderWarning()}

      <Box
        aria-hidden
        sx={{
          top: 12,
          right: 12,
          width: 44,
          height: 44,
          display: 'grid',
          borderRadius: '50%',
          placeItems: 'center',
          position: 'absolute',
          color: closeOnColor ? '#fff' : INK,
          // eslint-disable-next-line no-nested-ternary
          bgcolor: closeOnColor ? 'rgba(0, 0, 0, 0.2)' : warning ? 'transparent' : '#fff',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      </Box>
    </Box>
  );
}
