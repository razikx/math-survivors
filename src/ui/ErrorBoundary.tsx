import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error && error.message ? error.message : 'Unexpected error',
    };
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="boot-error" role="alert">
          <div className="boot-error-card">
            <h1>Oops! Mission Interrupted</h1>
            <p className="boot-error-message">{this.state.message}</p>
            <button
              type="button"
              className="boot-error-button"
              onClick={() => window.location.reload()}
            >
              Reload Ship
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
