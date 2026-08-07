import React from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@flip/ui";
import { I18nProvider } from "./i18n";
import App from "./App";
import "@flip/ui/styles/globals.css";
import "./index.css";

createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <ThemeProvider defaultTheme="system" storageKey="flip.theme">
            <I18nProvider>
                <App />
            </I18nProvider>
        </ThemeProvider>
    </React.StrictMode>
);
