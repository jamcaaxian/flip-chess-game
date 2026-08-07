import { useEffect, useState } from "react";
import { TooltipProvider } from "@flip/ui";
import Home from "./components/Home";
import LocalGame from "./components/LocalGame";
import AiGame from "./components/AiGame";
import OnlineGame from "./components/OnlineGame";
import Tutorial from "./components/Tutorial";

export type Route = "home" | "local" | "ai" | "online" | "tutorial";

function parseRoute(): Route {
    const h = window.location.hash.replace(/^#\/?/, "");
    if (h === "local" || h === "ai" || h === "online" || h === "tutorial")
        return h;
    return "home";
}

export function go(route: Route): void {
    window.location.hash = `/${route}`;
}

export default function App() {
    const [route, setRoute] = useState<Route>(parseRoute);

    useEffect(() => {
        const onHash = () => setRoute(parseRoute());
        window.addEventListener("hashchange", onHash);
        return () => window.removeEventListener("hashchange", onHash);
    }, []);

    return (
        <TooltipProvider>
            <div
                key={route}
                className="route-fade-in flex min-h-screen w-full flex-col items-center"
            >
                {route === "home" && <Home />}
                {route === "local" && <LocalGame />}
                {route === "ai" && <AiGame />}
                {route === "online" && <OnlineGame />}
                {route === "tutorial" && <Tutorial />}
            </div>
        </TooltipProvider>
    );
}
