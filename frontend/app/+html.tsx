// @ts-nocheck
import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

// Colori della pagina web prima che parta l'app: seguono la versione scura o chiara (EXPO_PUBLIC_THEME=light)
const isLight = process.env.EXPO_PUBLIC_THEME === 'light';
const pageBackground = isLight ? '#F6F4EC' : '#0C0E09';
const fieldBackground = isLight ? '#FFFFFF' : '#171A10';
const textColor = isLight ? '#1B1F12' : '#FFFFFF';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en" style={{ height: "100%" }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        {/*
          Disable body scrolling on web to make ScrollView components work correctly.
          If you want to enable scrolling, remove `ScrollViewStyleReset` and
          set `overflow: auto` on the body style below.
        */}
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              body > div:first-child { position: fixed !important; top: 0; left: 0; right: 0; bottom: 0; }
              [role="tablist"] [role="tab"] * { overflow: visible !important; }
              [role="heading"], [role="heading"] * { overflow: visible !important; }
              input, textarea, div:focus, div:focus-visible { outline: none !important; }
              input:-webkit-autofill,
              input:-webkit-autofill:hover,
              input:-webkit-autofill:focus {
                -webkit-box-shadow: 0 0 0 1000px ${fieldBackground} inset !important;
                -webkit-text-fill-color: ${textColor} !important;
                caret-color: ${textColor};
                transition: background-color 9999s ease-in-out 0s;
              }
            `,
          }}
        />
      </head>
      <body
        style={{
          margin: 0,
          height: "100%",
          backgroundColor: pageBackground,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </body>
    </html>
  );
}
