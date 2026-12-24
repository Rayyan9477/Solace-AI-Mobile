/** What can be done with a conversation as a whole. */
import React from "react";

import { formatDay } from "../../../shared/utils/dates";
import { ConfirmDelete } from "../ConfirmDelete";

/** Conversations have no name of their own. */
export function conversationTitle(createdAt: number): string {
  const day = formatDay(createdAt);
  return `Conversation from ${/\d/.test(day) ? day : day.toLowerCase()}`;
}

export interface ConversationMenuProps {
  visible: boolean;
  /** The server keeps its own copy, and has no way to delete just one. */
  isOnServer?: boolean;
  onClose: () => void;
  onDelete: () => void;
}

export function ConversationMenu({
  visible,
  isOnServer = false,
  onClose,
  onDelete,
}: ConversationMenuProps): React.ReactElement {
  return (
    <ConfirmDelete
      visible={visible}
      title={isOnServer ? "Take this conversation off your list?" : "Delete this conversation?"}
      text={
        isOnServer
          ? "You won't be able to open it again. Solace's server still has a copy. One conversation can't be deleted there yet."
          : undefined
      }
      confirm={isOnServer ? "Take it off" : "Delete"}
      onKeep={onClose}
      onDelete={onDelete}
    />
  );
}
