import { Component, type ErrorInfo, type ReactNode } from "react";

import { Notice } from "./Notice";
import { Button } from "./ui";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("artifacts page crashed", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <Notice title="This page didn't load" body="Something went wrong while showing it. Reload to try again." action={<Button tone="primary" onClick={() => location.reload()}>Reload</Button>} />;
  }
}
