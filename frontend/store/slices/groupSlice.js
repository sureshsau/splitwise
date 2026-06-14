// store/slices/groupSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '@/lib/api';

export const fetchGroups = createAsyncThunk('groups/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/groups');
    return data.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Failed to fetch groups');
  }
});

export const fetchGroupById = createAsyncThunk('groups/fetchById', async (groupId, { rejectWithValue }) => {
  try {
    const { data } = await api.get(`/groups/${groupId}`);
    return data.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Failed to fetch group');
  }
});

export const createGroup = createAsyncThunk('groups/create', async (groupData, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/groups', groupData);
    return data.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Failed to create group');
  }
});

export const fetchGroupBalances = createAsyncThunk('groups/fetchBalances', async (groupId, { rejectWithValue }) => {
  try {
    const { data } = await api.get(`/groups/${groupId}/balances`);
    return { groupId, balances: data.data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.message);
  }
});

const groupSlice = createSlice({
  name: 'groups',
  initialState: {
    list: [],
    current: null,
    balances: {},
    isLoading: false,
    error: null,
  },
  reducers: {
    setCurrentGroup: (state, action) => { state.current = action.payload; },
    clearCurrentGroup: (state) => { state.current = null; },
    updateBalances: (state, action) => {
      const { groupId, balances } = action.payload;
      state.balances[groupId] = balances;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchGroups.pending, (state) => { state.isLoading = true; })
      .addCase(fetchGroups.fulfilled, (state, action) => {
        state.isLoading = false; state.list = action.payload;
      })
      .addCase(fetchGroups.rejected, (state, action) => {
        state.isLoading = false; state.error = action.payload;
      })
      .addCase(fetchGroupById.fulfilled, (state, action) => {
        state.current = action.payload;
        const idx = state.list.findIndex((g) => g.id === action.payload.id);
        if (idx !== -1) state.list[idx] = { ...state.list[idx], ...action.payload };
      })
      .addCase(createGroup.fulfilled, (state, action) => {
        state.list.unshift(action.payload);
      })
      .addCase(fetchGroupBalances.fulfilled, (state, action) => {
        state.balances[action.payload.groupId] = action.payload.balances;
      });
  },
});

export const { setCurrentGroup, clearCurrentGroup, updateBalances } = groupSlice.actions;
export default groupSlice.reducer;
