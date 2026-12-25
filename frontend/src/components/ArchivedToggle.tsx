import { FormControlLabel, Switch } from '@mui/material';

export default function ArchivedToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <FormControlLabel
      control={<Switch checked={checked} onChange={(e) => onChange(e.target.checked)} />}
      label="Show archived"
      sx={{ color: 'text.secondary', mr: 0 }}
    />
  );
}
