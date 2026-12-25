import React from "react";
import { Snackbar, Alert } from "@mui/material";

interface ErrorSnackbarProps {
  error: string | null;
  onClose: () => void;
  autoHideDuration?: number;
}

export const ErrorSnackbar: React.FC<ErrorSnackbarProps> = ({
  error,
  onClose,
  autoHideDuration = 5000,
}) => (
  <Snackbar
    open={!!error}
    autoHideDuration={autoHideDuration}
    onClose={onClose}
    anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
  >
    <Alert
      severity="error"
      variant="filled"
      onClose={onClose}
      sx={{ width: "100%", color: "#fff", "& .MuiAlert-icon": { color: "#fff" } }}
    >
      {error}
    </Alert>
  </Snackbar>
);

export default ErrorSnackbar;
