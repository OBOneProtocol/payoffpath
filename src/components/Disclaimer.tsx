import type { ReactNode } from "react";
import { DeleteDataControl } from "./DeleteDataControl";

interface DisclaimerProps {
  onDeleteAllData: () => void;
  children?: ReactNode;
}

export function Disclaimer({ onDeleteAllData, children }: DisclaimerProps) {
  return (
    <footer className="disclaimer" role="contentinfo">
      <p>
        <strong>Not financial, legal or tax advice.</strong> PayoffPath is a calculator.
        Projections are estimates from the numbers you enter and assume constant APRs and
        payments, so your issuer's billing rules can give different results. Negotiation scripts
        are templates.
      </p>
      <p>
        <strong>Everything runs in your browser.</strong> What you enter is saved only in this
        browser's local storage and is never sent to a server. PayoffPath never contacts anyone or
        moves money. Don't enter account numbers or passwords; it doesn't need them.
      </p>
      <p>
        <strong>No warranty.</strong> PayoffPath is provided as is, without warranty of any kind.
        Check the numbers before you act on them.
      </p>
      {children}
      <DeleteDataControl onDelete={onDeleteAllData} />
    </footer>
  );
}
