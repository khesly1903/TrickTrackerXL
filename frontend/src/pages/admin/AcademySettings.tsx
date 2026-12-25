import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Autocomplete, Avatar, Box, Button, Card, CardContent, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import { ImagePlus, Trash2 } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { getMyAcademy, updateMyAcademy } from '../../api/academy.api';
import { apiErrorMessage } from '../../api/axiosInstance';
import type { Academy } from '../../api/types';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { resizeImageToDataUrl } from '../../utils/resizeImage';

const timezones = (): string[] => {
  try {
    return (Intl as any).supportedValuesOf('timeZone');
  } catch {
    return ['UTC'];
  }
};

export default function AcademySettings() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const zones = useMemo(() => timezones(), []);
  const fileInput = useRef<HTMLInputElement>(null);
  const [academy, setAcademy] = useState<Academy | null>(null);
  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoDarkUrl, setLogoDarkUrl] = useState<string | null>(null);
  const darkInput = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getMyAcademy()
      .then((a) => {
        setAcademy(a);
        setName(a.name);
        setTimezone(a.timezone);
        setLogoUrl(a.logoUrl);
        setLogoDarkUrl(a.logoDarkUrl);
      })
      .catch((err) => showToast(apiErrorMessage(err, 'Could not load the academy.'), 'error'));
  }, [showToast]);

  const handleLogo = async (file: File | undefined, setter: (v: string) => void = setLogoUrl) => {
    if (!file) return;
    try {
      setter(await resizeImageToDataUrl(file));
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateMyAcademy({ name, timezone, logoUrl, logoDarkUrl });
      setAcademy(updated);
      await refreshUser();
      showToast('Academy saved.');
    } catch (err) {
      showToast(apiErrorMessage(err, 'Could not save.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!academy) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const dirty =
    name !== academy.name ||
    timezone !== academy.timezone ||
    logoUrl !== academy.logoUrl ||
    logoDarkUrl !== academy.logoDarkUrl;

  return (
    <>
      <PageHeader title="Academy settings" />
      <Card sx={{ maxWidth: 640 }}>
        <CardContent sx={{ p: 3 }}>
          <form onSubmit={handleSubmit}>
            <Stack spacing={3}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar src={logoUrl ?? undefined} variant="rounded" sx={{ width: 72, height: 72, bgcolor: 'primary.main', fontSize: '1.6rem', fontWeight: 800 }}>
                  {name[0]?.toUpperCase()}
                </Avatar>
                <Box>
                  <Typography fontWeight={600}>Logo</Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}>
                    <Button variant="outlined" startIcon={<ImagePlus size={16} />} onClick={() => fileInput.current?.click()}>
                      {logoUrl ? 'Change' : 'Upload'}
                    </Button>
                    {logoUrl && (
                      <Button color="error" startIcon={<Trash2 size={16} />} onClick={() => setLogoUrl(null)}>
                        Remove
                      </Button>
                    )}
                  </Stack>
                  <input
                    ref={fileInput}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    hidden
                    onChange={(e) => {
                      void handleLogo(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar src={logoDarkUrl ?? undefined} variant="rounded" sx={{ width: 72, height: 72, bgcolor: '#1A2430' }}>
                  {name[0]?.toUpperCase()}
                </Avatar>
                <Box>
                  <Typography fontWeight={600}>Logo for dark backgrounds</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Optional. Certificates can use either logo as the medal.
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}>
                    <Button variant="outlined" startIcon={<ImagePlus size={16} />} onClick={() => darkInput.current?.click()}>
                      {logoDarkUrl ? 'Change' : 'Upload'}
                    </Button>
                    {logoDarkUrl && (
                      <Button color="error" startIcon={<Trash2 size={16} />} onClick={() => setLogoDarkUrl(null)}>
                        Remove
                      </Button>
                    )}
                  </Stack>
                  <input
                    ref={darkInput}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    hidden
                    onChange={(e) => {
                      void handleLogo(e.target.files?.[0], setLogoDarkUrl);
                      e.target.value = '';
                    }}
                  />
                </Box>
              </Box>
              <TextField label="Academy name" value={name} onChange={(e) => setName(e.target.value)} required fullWidth />
              <Autocomplete
                options={zones}
                value={timezone}
                onChange={(_e, v) => v && setTimezone(v)}
                disableClearable
                renderInput={(params) => (
                  <TextField {...params} label="Timezone" helperText="Used for monthly skill goals and dates." />
                )}
              />
              <Box>
                <Button type="submit" variant="contained" disabled={!dirty || saving || !name.trim()}>
                  {saving ? 'Saving…' : 'Save'}
                </Button>
              </Box>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
