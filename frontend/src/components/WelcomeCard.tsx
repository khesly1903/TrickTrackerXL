import type { ReactNode } from 'react';
import { Box, Card, CardContent, Typography } from '@mui/material';

/** Placeholder home content until the portal's real pages land. */
export default function WelcomeCard({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <Card>
      <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', p: 3 }}>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2.5,
            bgcolor: 'secondary.main',
            color: 'secondary.contrastText',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="h6">{title}</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {text}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}
