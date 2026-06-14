// store/slices/chatSlice.js
import { createSlice } from '@reduxjs/toolkit';

const chatSlice = createSlice({
  name: 'chat',
  initialState: {
    messagesByRoom: {},   // { [groupId]: Message[] }
    typingUsers: {},      // { [groupId]: { userId, name }[] }
    unreadCounts: {},     // { [groupId]: number }
  },
  reducers: {
    setMessages: (state, action) => {
      const { groupId, messages } = action.payload;
      state.messagesByRoom[groupId] = messages;
    },
    addMessage: (state, action) => {
      const { groupId, message } = action.payload;
      if (!state.messagesByRoom[groupId]) state.messagesByRoom[groupId] = [];
      state.messagesByRoom[groupId].push(message);
    },
    prependMessages: (state, action) => {
      const { groupId, messages } = action.payload;
      if (!state.messagesByRoom[groupId]) state.messagesByRoom[groupId] = [];
      state.messagesByRoom[groupId] = [...messages, ...state.messagesByRoom[groupId]];
    },
    setTypingUsers: (state, action) => {
      const { groupId, user, isTyping } = action.payload;
      if (!state.typingUsers[groupId]) state.typingUsers[groupId] = [];
      if (isTyping) {
        const exists = state.typingUsers[groupId].find((u) => u.userId === user.userId);
        if (!exists) state.typingUsers[groupId].push(user);
      } else {
        state.typingUsers[groupId] = state.typingUsers[groupId].filter((u) => u.userId !== user.userId);
      }
    },
    incrementUnread: (state, action) => {
      const { groupId } = action.payload;
      state.unreadCounts[groupId] = (state.unreadCounts[groupId] || 0) + 1;
    },
    clearUnread: (state, action) => {
      state.unreadCounts[action.payload] = 0;
    },
  },
});

export const { setMessages, addMessage, prependMessages, setTypingUsers, incrementUnread, clearUnread } = chatSlice.actions;
export default chatSlice.reducer;
