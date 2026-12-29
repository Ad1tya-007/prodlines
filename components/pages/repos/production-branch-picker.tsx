'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { trackedBranch } from '@/lib/github/branch';
import {
  useRepositoryBranches,
  useUpdateRepositoryBranch,
} from '@/lib/hooks/use-repositories';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import { setSelectedRepository } from '@/lib/store/repositorySlice';

interface ProductionBranchPickerProps {
  repo: {
    id: string;
    owner: string;
    name: string;
    full_name: string;
    default_branch: string;
    production_branch?: string | null;
  };
}

export function ProductionBranchPicker({ repo }: ProductionBranchPickerProps) {
  const current = trackedBranch(repo);
  const { data: branches = [], isLoading } = useRepositoryBranches(
    repo.owner,
    repo.name,
  );
  const updateBranch = useUpdateRepositoryBranch();
  const dispatch = useAppDispatch();
  const selected = useAppSelector((state) => state.repository.selectedRepository);
  const options = branches.includes(current) ? branches : [current, ...branches];

  return (
    <Select
      value={current}
      disabled={isLoading || updateBranch.isPending}
      onValueChange={async (branch) => {
        const updated = await updateBranch.mutateAsync({
          id: repo.id,
          production_branch: branch,
        });
        if (selected?.id === repo.id) {
          dispatch(
            setSelectedRepository({
              ...selected,
              production_branch: updated.production_branch ?? branch,
            }),
          );
        }
      }}>
      <SelectTrigger className="h-8 w-36 hover-button bg-secondary/50">
        <SelectValue placeholder="Branch" />
      </SelectTrigger>
      <SelectContent>
        {options.map((branch) => (
          <SelectItem key={branch} value={branch}>
            {branch}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
