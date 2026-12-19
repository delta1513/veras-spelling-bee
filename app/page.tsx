"use client";

import { useState } from "react";
import Game from "@/components/Game";
import Hive from "@/components/Hive";
import About from "@/components/About";
import Landing from "@/components/Landing";
import type { Difficulty } from "@/lib/types";

export default function Home() {
  const [view, setView] = useState<"landing" | "hive" | Difficulty>("landing");
  const [about, setAbout] = useState(false);

  if (view === "landing") {
    return (
      <>
        <Landing
          onStart={setView}
          onHive={() => setView("hive")}
          onAbout={() => setAbout(true)}
        />
        {about && <About onClose={() => setAbout(false)} />}
      </>
    );
  }
  if (view === "hive") return <Hive onHome={() => setView("landing")} />;

  // Keying on difficulty resets all game state when a new round is started.
  return (
    <Game key={view} difficulty={view} onHome={() => setView("landing")} />
  );
}
