import { closeRoomPanel } from "@/lib/room-panel";
import { roomConversations } from "@/lib/bot-conversations";
import { usePhoneLayout } from "@/lib/use-media-query";
import { useStore, type Group } from "@/state/store";
import { ConversationsList } from "../bot-panel/ConversationsCard";
import { confirmConversationDelete } from "../ConversationRows";

/** The room's conversations in its panel, in the bot panel's Conversations card: the room's own chat, then the rest. */
export function RoomConversations({ group }: { group: Group }) {
  const { dispatch } = useStore();
  const phone = usePhoneLayout();
  return (
    <ConversationsList
      name={group.name}
      conversations={roomConversations(group)}
      onOpen={(threadId) => {
        if (threadId !== group.threadId) dispatch({ type: "switchGroupTask", groupId: group.id, threadId });
        if (phone) {
          closeRoomPanel();
          dispatch({ type: "toggleSettings", open: false });
        }
      }}
      onRename={group.dm ? undefined : (threadId, title) => dispatch({ type: "renameGroupTask", groupId: group.id, threadId, title })}
      onArchive={group.dm ? undefined : (threadId) => dispatch({ type: "archiveGroupTask", groupId: group.id, threadId, archivedAt: Date.now() })}
      onDelete={group.dm ? undefined : (conversation) => void confirmConversationDelete(conversation).then((confirmed) => {
        if (confirmed) dispatch({ type: "deleteGroupTask", groupId: group.id, threadId: conversation.threadId });
      })}
    />
  );
}
