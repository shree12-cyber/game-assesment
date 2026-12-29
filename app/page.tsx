
"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import GameUI from "@/components/game/GameUI";

const Scene = dynamic(() => import("@/components/Scene"), {
  ssr: false,
  loading: () => (
    <div className="loading-scene"><div className="loading-spinner" /><span>BUILDING YOUR HORIZON</span></div>
  ),
});

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div className="scene-error"><h2>The 3D world couldn’t start</h2><p>Enable hardware acceleration and WebGL in your browser, then reload.</p><button onClick={() => window.location.reload()}>Reload game</button></div>;
    return this.props.children;
  }
}

export default function Home() {
  return <main className="game-shell"><div className="scene-container"><SceneBoundary><Scene /></SceneBoundary></div><GameUI /></main>;
}
