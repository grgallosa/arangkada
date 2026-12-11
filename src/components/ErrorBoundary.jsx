import { Component } from 'react';

/** Last-resort UI if rendering throws, instead of a blank page. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[Arangkada] render error', error, info?.componentStack || '');
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="content">
        <div className="panel stack">
          <section aria-labelledby="crash-h">
            <h1 className="h-hero" id="crash-h">Something went wrong</h1>
            <p className="lead">Arangkada hit an unexpected error. Reloading will usually fix it — any in-progress exam is saved on this device.</p>
          </section>
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => window.location.reload()}>Reload</button>
          </div>
        </div>
      </main>
    );
  }
}
