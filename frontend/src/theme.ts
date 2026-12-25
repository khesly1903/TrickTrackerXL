import { createTheme } from '@mui/material/styles';

export const SIDEBAR_WIDTH = 240;

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#1F3A5F', light: '#3D5F8A', dark: '#132741' },
    secondary: { main: '#F5B83D', contrastText: '#1A2430' },
    background: { default: '#F4F6F9', paper: '#FFFFFF' },
    text: { primary: '#1A2430', secondary: '#5B6675' },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    h4: { fontWeight: 800, letterSpacing: '-0.02em' },
    h5: { fontWeight: 700, letterSpacing: '-0.01em' },
    h6: { fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiPaper: { styleOverrides: { rounded: { borderRadius: 14 } } },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { border: '1px solid #E3E7ED' } },
    },
  },
});

export default theme;
