import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../../../components/ui';

interface ProposalErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ProposalErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ProposalErrorBoundary extends React.Component<
  ProposalErrorBoundaryProps,
  ProposalErrorBoundaryState
> {
  constructor(props: ProposalErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ProposalErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error?.message || 'An unexpected rendering error occurred in Proposal Maker.',
    };
  }

  componentDidCatch(_error: Error, _info: React.ErrorInfo): void {
    // Error details intentionally withheld from external/public console dumps
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-xl bg-white dark:bg-[#20252E] border border-[#FECACA] dark:border-[#DC2626]/40 text-center space-y-3 my-4">
          <div className="w-10 h-10 rounded-full mx-auto flex items-center justify-center bg-[#FEF2F2] text-[#DC2626]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
            {this.props.fallbackTitle || 'Something went wrong in Proposal Maker'}
          </h3>
          <p className="text-xs text-[#667085] dark:text-[#98A2B3] max-w-md mx-auto">
            {this.state.errorMessage}
          </p>
          <div className="pt-1">
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={this.handleReset}
            >
              Try Again
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
