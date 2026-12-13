function chronological(a, b) {
  return (
    Number(new Date(a.createdAt)) - Number(new Date(b.createdAt)) ||
    a.id.localeCompare(b.id)
  );
}

export function mergeMessages(current, incoming) {
  const messages = new Map(current.map((message) => [message.id, message]));
  const clientIds = new Map();
  const clientKey = (message) =>
    message.clientMessageId && `${message.sender}:${message.clientMessageId}`;
  for (const item of current) {
    const key = clientKey(item);
    if (key) clientIds.set(key, item.id);
  }
  for (const item of incoming) {
    const key = clientKey(item);
    const matchingId = key && clientIds.get(key);
    const existing = messages.get(item.id) || messages.get(matchingId);
    if (matchingId && matchingId !== item.id) messages.delete(matchingId);
    if (key) clientIds.set(key, item.id);
    messages.set(item.id, {
      ...existing,
      ...item,
      senderDetails: item.senderDetails ?? existing?.senderDetails,
      readAt: item.readAt ?? existing?.readAt,
    });
  }
  return [...messages.values()].sort(chronological);
}

export function applyReceipt(messages, receipt) {
  const anchor = messages.find(
    (message) => message.id === receipt.lastReadMessageId,
  );
  if (!receipt.readAt || !anchor) return messages;
  return messages.map((message) =>
    message.sender !== receipt.readerId &&
    !message.readAt &&
    chronological(message, anchor) <= 0
      ? { ...message, readAt: receipt.readAt }
      : message,
  );
}
