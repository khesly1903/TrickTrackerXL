import { useEffect, useRef, useState } from 'react';
import { Box, DialogContent, Fade } from '@mui/material';
import type { DialogContentProps } from '@mui/material';
import { ChevronDown } from 'lucide-react';

/**
 * Drop-in replacement for MUI's DialogContent that shows a floating
 * "scroll for more" hint whenever the content overflows and the user
 * hasn't reached the bottom yet. Fades out once fully scrolled down.
 */
export default function ScrollableDialogContent({ children, sx, ...rest }: DialogContentProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const check = () => {
      const hasOverflow = el.scrollHeight > el.clientHeight + 1;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      setShowHint(hasOverflow && !atBottom);
    };

    check();
    el.addEventListener('scroll', check, { passive: true });
    const resizeObserver = new ResizeObserver(check);
    resizeObserver.observe(el);
    // Content height can change (step/section switches, validation errors)
    // without the element itself resizing — track DOM mutations too.
    const mutationObserver = new MutationObserver(check);
    mutationObserver.observe(el, { childList: true, subtree: true, characterData: true });

    return () => {
      el.removeEventListener('scroll', check);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [children]);

  return (
    <Box
      sx={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        flex: '1 1 auto',
        minHeight: 0,
      }}
    >
      <DialogContent ref={ref} sx={{ flex: '1 1 auto', minHeight: 0, ...sx }} {...rest}>
        {children}
      </DialogContent>
      <Fade in={showHint}>
        <Box
          sx={{
            position: 'absolute',
            bottom: 8,
            left: '50%',
            transform: 'translateX(-50%)',
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 30,
            height: 30,
            borderRadius: '50%',
            bgcolor: 'background.paper',
            boxShadow: 2,
            color: 'text.secondary',
            animation: 'scrollHintBounce 1.4s ease-in-out infinite',
            '@keyframes scrollHintBounce': {
              '0%, 100%': { transform: 'translateX(-50%) translateY(0)' },
              '50%': { transform: 'translateX(-50%) translateY(4px)' },
            },
          }}
        >
          <ChevronDown size={18} />
        </Box>
      </Fade>
    </Box>
  );
}
