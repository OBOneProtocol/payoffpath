import { Component, type ReactNode } from "react";
import { DeleteDataControl } from "./DeleteDataControl";

interface PlannerErrorBoundaryProps {
  children: ReactNode;
  onDeleteAllData: () => void;
}

interface PlannerErrorBoundaryState {
  hasError: boolean;
}

/**
 * Keeps a calculation error from blanking the whole page. Saved data is the
 * most likely cause of a repeat failure, so the fallback offers to delete it.
 */
export class PlannerErrorBoundary extends Component<PlannerErrorBoundaryProps, PlannerErrorBoundaryState> {
  state: PlannerErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): PlannerErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="card" role="alert">
        <h2>Something went wrong</h2>
        <p>
          PayoffPath couldn't build your plan. Nothing was sent anywhere. Try again, or delete
          your saved data to start over.
        </p>
        <div className="delete-data-actions">
          <button type="button" className="btn btn-secondary" onClick={() => this.setState({ hasError: false })}>
            Try again
          </button>
        </div>
        <DeleteDataControl onDelete={this.props.onDeleteAllData} />
      </div>
    );
  }
}
