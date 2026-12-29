import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface Repository {
  id: string;
  full_name: string;
  owner: string;
  name: string;
  default_branch: string;
  production_branch?: string | null;
  description?: string | null;
  private?: boolean;
  language?: string | null;
  stars?: number;
  forks?: number;
}

interface RepositoryState {
  selectedRepository: Repository | null;
  overviewScope: 'repo' | 'all';
}

const initialState: RepositoryState = {
  selectedRepository: null,
  overviewScope: 'repo',
};

const repositorySlice = createSlice({
  name: 'repository',
  initialState,
  reducers: {
    setSelectedRepository: (
      state,
      action: PayloadAction<Repository | null>,
    ) => {
      state.selectedRepository = action.payload;
      state.overviewScope = 'repo';
    },
    setOverviewScope: (state, action: PayloadAction<'repo' | 'all'>) => {
      state.overviewScope = action.payload;
    },
    clearSelectedRepository: (state) => {
      state.selectedRepository = null;
      state.overviewScope = 'repo';
    },
  },
});

export const {
  setSelectedRepository,
  setOverviewScope,
  clearSelectedRepository,
} =
  repositorySlice.actions;
export default repositorySlice.reducer;
