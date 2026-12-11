"use client";

import {
  approveShop,
  reactivateShop,
  rejectShop,
  suspendShop,
} from "@/actions/admin";
import { closeAppeal } from "@/actions/appeals";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { ReasonDialog } from "@/components/admin/reason-dialog";

type ShopRef = { shopId: string; shopName: string };

export function ApproveButton({ shopId, shopName }: ShopRef) {
  return (
    <ConfirmActionButton
      triggerLabel="Approve"
      title={`Approve ${shopName}?`}
      description="The shop becomes visible to customers, the owner gets the shop dashboard, and stock rows are created for every item."
      confirmLabel="Approve"
      successMessage="Shop approved."
      action={() => approveShop(shopId)}
    />
  );
}

export function RejectButton({ shopId, shopName }: ShopRef) {
  return (
    <ReasonDialog
      triggerLabel="Reject"
      title={`Reject ${shopName}?`}
      description="The owner sees this reason and can fix the details and resubmit."
      confirmLabel="Reject"
      successMessage="Shop rejected."
      action={(reason) => rejectShop({ shopId, reason })}
    />
  );
}

export function SuspendButton({ shopId, shopName }: ShopRef) {
  return (
    <ReasonDialog
      triggerLabel="Suspend"
      title={`Suspend ${shopName}?`}
      description="Customers won't see this shop until you reactivate it. The owner sees this reason."
      confirmLabel="Suspend"
      successMessage="Shop suspended."
      action={(reason) => suspendShop({ shopId, reason })}
    />
  );
}

export function ReactivateButton({ shopId, shopName }: ShopRef) {
  return (
    <ConfirmActionButton
      triggerLabel="Reactivate"
      title={`Reactivate ${shopName}?`}
      description="The shop becomes visible to customers again."
      confirmLabel="Reactivate"
      successMessage="Shop reactivated."
      action={() => reactivateShop(shopId)}
    />
  );
}

/** Shop appeal: reply and close; the shop stays suspended. */
export function CloseAppealButton({
  appealId,
  shopName,
}: {
  appealId: string;
  shopName: string;
}) {
  return (
    <ReasonDialog
      triggerLabel="Reply & close"
      triggerVariant="outline"
      fieldLabel="Reply"
      maxLength={1000}
      title={`Reply to ${shopName}`}
      description="The owner sees your reply. The shop stays suspended, and the owner can send a new request later."
      confirmLabel="Send reply & close"
      successMessage="Reply sent. The request is closed."
      action={(reply) => closeAppeal({ appealId, reply })}
    />
  );
}
