import { useQuery } from '@tanstack/react-query';
import { listDirectory } from '../../../ipc/commands';

/**
 * Hook to fetch directory entries for a sidebar path.
 */
export const useSidebarTree = (path: string, enabled: boolean) => {
    const query = useQuery({
        queryKey: ['sidebar-tree', path],
        queryFn: async () => {
            const result = await listDirectory(path);
            // Sidebar usually only shows directories or filters them
            return result.filter(e => e.is_dir);
        },
        enabled: enabled && !!path,
        staleTime: 1000 * 60 * 10, // 10 minutes cache for tree
    });

    return query;
};
