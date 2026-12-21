"use client";

import { createTheme } from "@mui/material/styles";

const theme = createTheme({
  palette: {
    primary: {
      main: "#915916",
      light: "#FCF3E5",
      dark: "#704212",
      contrastText: "#FFFFFF",
    },

    secondary: {
      main: "#C49752",
    },

    background: {
      default: "#F8F7F4",
      paper: "#FFFFFF",
    },

    text: {
      primary: "#282824",
      secondary: "#696861",
    },

    success: {
      main: "#137157",
    },

    warning: {
      main: "#B7791F",
    },

    error: {
      main: "#C0392B",
    },

    divider: "#EAE7DF",
  },

  typography: {
    fontFamily: '"FirstDay Prompt", Tahoma, sans-serif',

    h1: {
      fontSize: "2rem",
      fontWeight: 600,
    },

    h2: {
      fontSize: "1.5rem",
      fontWeight: 600,
    },

    h3: {
      fontSize: "1.25rem",
      fontWeight: 600,
    },

    h4: {
      fontSize: "1.125rem",
      fontWeight: 600,
    },

    body1: {
      fontSize: "1rem",
    },

    body2: {
      fontSize: "0.875rem",
    },

    button: {
      textTransform: "none",
      fontWeight: 500,
    },
  },

  shape: {
    borderRadius: 12,
  },

  components: {
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 10,
          padding: "10px 20px",
        },
      },
    },

    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          boxShadow: "none",
          border: "1px solid #EAE7DF",
        },
      },
    },

    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 18,
        },
      },
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
        },
      },
    },
  },
});

export default theme;
