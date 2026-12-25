import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@openrunable/ui/button';

/** Keeps a rendering failure inside one screen, so navigation still works. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('Screen failed to render', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex min-h-full flex-col items-center justify-center px-8 pb-12 text-center">
        <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.025em]">This screen stopped working</h1>
        <p className="mt-2 max-w-[420px] text-sm leading-6 text-muted-foreground">
          Your saved settings are not affected. Try again, or open another section from the sidebar.
        </p>
        <Button type="button" className="mt-6" onClick={() => this.setState({ failed: false })}>Try again</Button>
      </div>
    );
  }
}
