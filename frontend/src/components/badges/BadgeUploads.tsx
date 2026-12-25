import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Tooltip,
  Typography,
} from '@mui/material';
import { ImageUp, Trash2 } from 'lucide-react';
import type { BadgeImage, BadgeShape } from '../../api/types';
import { addBadgeImage, getBadgeImages, removeBadgeImage } from '../../api/badges.api';
import AppDialog from '../AppDialog';
import BadgeMedal from './BadgeMedal';
import { IMAGE_ACCEPT, toBadgeImage } from './badgeImage';

interface Props {
  /** The picked artwork (null = the icon is used). */
  value: string | null | undefined;
  color: string;
  shape: BadgeShape;
  onChange: (imageData: string | null) => void;
  onError: (message: string) => void;
  /** Label of the button that clears the pick (default: back to the icon). */
  clearLabel?: string;
  /** Hint under the tiles (default: about the badge icon). */
  hint?: string;
}

const TILE = 56;

const tileSx = (selected: boolean, color: string) => ({
  position: 'relative',
  width: TILE,
  height: TILE,
  borderRadius: '0.5rem',
  border: 2,
  borderColor: selected ? color : 'transparent',
  display: 'grid',
  placeItems: 'center',
  '&:hover .upload-remove, &:focus-within .upload-remove': { opacity: 1 },
  '@media (hover: none)': { '& .upload-remove': { opacity: 1 } },
});

/**
 * The academy's uploaded artwork: upload a new picture or reuse an earlier one.
 * Picking one replaces the icon; removing one from the list changes no badge.
 */
const BadgeUploads: React.FC<Props> = ({ value, color, shape, onChange, onError, clearLabel, hint }) => {
  const [images, setImages] = useState<BadgeImage[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmImg, setConfirmImg] = useState<BadgeImage | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    getBadgeImages()
      .then(setImages)
      .catch(() => setImages([]));
  }, []);

  const upload = async (file: File) => {
    setUploading(true);
    let data: string;
    try {
      data = await toBadgeImage(file);
    } catch (err) {
      onError((err as Error).message);
      setUploading(false);
      return;
    }
    onChange(data);
    try {
      // Same picture again → the API returns the existing entry.
      const img = await addBadgeImage(data);
      setImages((list) => [img, ...(list ?? []).filter((i) => i.id !== img.id)]);
    } catch {
      onError("The image is on this badge, but it couldn't be added to your uploads.");
    } finally {
      setUploading(false);
    }
  };

  const remove = async (img: BadgeImage) => {
    setRemoving(true);
    try {
      await removeBadgeImage(img.id);
      setImages((list) => (list ?? []).filter((i) => i.id !== img.id));
      setConfirmImg(null);
    } catch {
      onError('Could not remove the image.');
    } finally {
      setRemoving(false);
    }
  };
  const confirmUsed = confirmImg?.usedBy ?? 0;

  // The badge's own picture, when it's no longer (or never was) in the library.
  const orphan = value && images && !images.some((i) => i.imageData === value) ? value : null;

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Your uploads
        </Typography>
        {value && (
          <Button onClick={() => onChange(null)} sx={{ py: 0 }}>
            {clearLabel ?? 'Use the icon instead'}
          </Button>
        )}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 0.5 }}>
        <Tooltip title="PNG, JPEG, WebP or SVG">
          <ButtonBase
            component="label"
            disabled={uploading}
            sx={{
              height: TILE,
              px: 1.5,
              display: 'flex',
              flexDirection: 'column',
              gap: 0.25,
              fontSize: '0.75rem',
              fontWeight: 600,
              borderRadius: '0.5rem',
              border: '2px dashed',
              borderColor: 'divider',
              color: 'text.secondary',
              '&:hover': { borderColor: 'primary.main', color: 'primary.main' },
            }}
          >
            {uploading ? <CircularProgress size={18} /> : <ImageUp size={18} />}
            Upload my own
            <input
              hidden
              type="file"
              accept={IMAGE_ACCEPT}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) upload(file);
              }}
            />
          </ButtonBase>
        </Tooltip>

        {orphan && (
          <Tooltip title="This badge's current image (not in your uploads)">
            <Box sx={tileSx(true, color)}>
              <BadgeMedal icon="award" color={color} shape={shape} imageData={orphan} size={40} />
            </Box>
          </Tooltip>
        )}

        {images === null ? (
          <Box sx={{ width: TILE, height: TILE, display: 'grid', placeItems: 'center' }}>
            <CircularProgress size={18} />
          </Box>
        ) : (
          images.map((img) => {
            const selected = img.imageData === value;
            const used = img.usedBy ?? 0;
            return (
              <Box key={img.id} sx={tileSx(selected, color)}>
                <Tooltip title={used ? `Used by ${used} ${used === 1 ? 'badge' : 'badges'}` : 'Not used yet'}>
                  <ButtonBase
                    onClick={() => onChange(img.imageData)}
                    aria-label="Use this image"
                    aria-pressed={selected}
                    sx={{ borderRadius: '0.4rem', p: '2px' }}
                  >
                    <BadgeMedal icon="award" color={color} shape={shape} imageData={img.imageData} size={40} />
                  </ButtonBase>
                </Tooltip>
                <Tooltip title="Delete from your uploads">
                  <IconButton
                    className="upload-remove"
                    aria-label="Delete from your uploads"
                    onClick={() => setConfirmImg(img)}
                    sx={{
                      position: 'absolute',
                      top: -8,
                      right: -8,
                      p: '2px',
                      opacity: 0,
                      bgcolor: 'background.paper',
                      border: 1,
                      borderColor: 'divider',
                      transition: 'opacity 120ms',
                      '&:hover': { bgcolor: 'background.paper', color: 'error.main' },
                    }}
                  >
                    <Trash2 size={12} />
                  </IconButton>
                </Tooltip>
              </Box>
            );
          })
        )}
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
        {hint ?? 'PNG, JPEG, WebP or SVG, cropped to a square. Picking one replaces the icon.'}
      </Typography>

      <AppDialog open={!!confirmImg} onClose={() => !removing && setConfirmImg(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete from your uploads?</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {confirmImg && (
              <BadgeMedal icon="award" color={color} shape={shape} imageData={confirmImg.imageData} size={48} />
            )}
            <Typography variant="body2" color="text.secondary">
              This deletes the picture from your uploads library — it won't be offered here any more.
              {confirmUsed > 0 &&
                ` ${confirmUsed === 1 ? 'The badge' : `The ${confirmUsed} badges`} already using it will keep it.`}
            </Typography>
          </Box>
          {/* The ✕ is easy to mistake for "stop using it here". */}
          <Alert severity="info">
            Don't want to delete it, just stop using it here? Click <strong>{clearLabel ?? 'Use the icon instead'}</strong> instead —
            the picture stays in your uploads.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmImg(null)} disabled={removing}>
            Cancel
          </Button>
          {confirmImg && value === confirmImg.imageData && (
            <Button
              onClick={() => {
                onChange(null);
                setConfirmImg(null);
              }}
              disabled={removing}
            >
              {clearLabel ?? 'Use the icon instead'}
            </Button>
          )}
          <Button
            color="error"
            variant="contained"
            disabled={removing}
            onClick={() => confirmImg && remove(confirmImg)}
          >
            {removing ? <CircularProgress size={18} color="inherit" /> : 'Delete'}
          </Button>
        </DialogActions>
      </AppDialog>
    </Box>
  );
};

export default BadgeUploads;
